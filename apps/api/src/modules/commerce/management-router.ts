import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { reverseOrderCoins } from "../rewards/ledger.js";
import { reverseOrderPromotions } from "../marketing/service.js";
import { createRazorpayRefund, isRazorpayConfigured } from "./razorpay.js";

export const commerceManagement = Router();

commerceManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(300);

commerceManagement.get("/orders", async (request, response) => {
  await requirePermission(request, "orders.operate");
  const items = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      user: { select: { id: true, email: true, displayName: true } },
      paymentIntent: { select: { publicReference: true, provider: true, status: true } },
    },
  });
  response.json({ items });
});

commerceManagement.post("/orders/:id/status", async (request, response) => {
  const actor = await requirePermission(request, "orders.operate");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const orderId = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      orderStatus: z.enum(["CONFIRMED", "IN_PRODUCTION", "SHIPPED", "DELIVERED", "CANCELLED"]),
      note: z.string().trim().min(3).max(300),
      trackingRef: z.string().trim().max(120).optional(),
    })
    .strict()
    .parse(request.body);

  const updated = await db.$transaction(
    async (tx) => {
      const before = found(
        await tx.order.findUnique({ where: { id: orderId }, include: { items: { include: { reservation: true } } } }),
        "Order not found.",
      );
      if (data.orderStatus === "CANCELLED") {
        for (const item of before.items) {
          if (item.reservation && item.reservation.status === "HELD") {
            await tx.inventoryReservation.update({ where: { id: item.reservation.id }, data: { status: "RELEASED" } });
            await tx.inventory.update({
              where: { id: item.reservation.inventoryId },
              data: { reserved: { decrement: item.reservation.quantity }, version: { increment: 1 } },
            });
          }
        }
        await reverseOrderCoins(tx, orderId, actor.actorId, `Reversed on staff cancellation: ${data.note}`);
        await reverseOrderPromotions(tx, orderId);
      }
      const next = await tx.order.update({ where: { id: orderId }, data: { orderStatus: data.orderStatus } });
      await tx.orderStatusEvent.create({
        data: {
          orderId,
          actorId: actor.actorId,
          previousStatus: before.orderStatus,
          newStatus: data.orderStatus,
          note: data.note,
          trackingRef: data.trackingRef ?? null,
        },
      });
      await recordActivity(
        tx,
        {
          actorId: actor.actorId,
          actorName: actor.actorName,
          sessionId: actor.sessionId,
          ipAddress: clientIp(request),
          action: "update_status",
          module: "orders",
          entityId: orderId,
          approvalStatus: null,
          reason: data.note,
          requestId: randomUUID(),
        },
        { orderStatus: before.orderStatus },
        { orderStatus: next.orderStatus, trackingRef: data.trackingRef ?? null },
      );
      return next;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(updated);
});

commerceManagement.get("/payments", async (request, response) => {
  await requirePermission(request, "payments.read");
  const items = await db.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      refunds: true,
      intent: { select: { publicReference: true, order: { select: { orderNumber: true, paymentStatus: true } } } },
    },
  });
  response.json({ items });
});

commerceManagement.get("/payments/reconciliation", async (request, response) => {
  await requirePermission(request, "payments.read");
  const [paidOrders, capturedPayments, failedEvents, refunds] = await Promise.all([
    db.order.count({ where: { paymentStatus: "PAID" } }),
    db.payment.aggregate({ where: { status: "CAPTURED" }, _sum: { amountMinor: true }, _count: true }),
    db.providerEvent.findMany({ where: { processedState: { not: "PROCESSED" } }, orderBy: { receivedAt: "desc" }, take: 25 }),
    db.refund.aggregate({ where: { status: { in: ["REQUESTED", "PROCESSING", "COMPLETED"] } }, _sum: { amountMinor: true }, _count: true }),
  ]);
  response.json({
    paidOrders,
    capturedCount: capturedPayments._count,
    capturedTotalMinor: capturedPayments._sum.amountMinor ?? 0,
    refundCount: refunds._count,
    refundTotalMinor: refunds._sum.amountMinor ?? 0,
    unprocessedEvents: failedEvents,
  });
});

commerceManagement.post("/refunds", async (request, response) => {
  const actor = await requirePermission(request, "refunds.approve");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      paymentId: uuidSchema,
      amountMinor: z.number().int().min(1).max(100_000_000),
      reason: reasonSchema,
      requestKey: z.string().trim().min(8).max(120),
    })
    .strict()
    .parse(request.body);

  const reserved = await db.$transaction(
    async (tx) => {
      const replay = await tx.refund.findUnique({ where: { requestKey: data.requestKey } });
      if (replay) return { replayed: true, refund: replay, payment: null };

      const payment = found(
        await tx.payment.findUnique({
          where: { id: data.paymentId },
          include: { refunds: true, intent: { include: { order: true } } },
        }),
        "Payment not found.",
      );
      if (payment.status !== "CAPTURED") {
        throw new ApiError(422, "NOT_REFUNDABLE", "Only captured payments can be refunded.");
      }
      const alreadyReserved = payment.refunds
        .filter((r) => r.status !== "FAILED")
        .reduce((sum, r) => sum + r.amountMinor, 0);
      if (alreadyReserved + data.amountMinor > payment.amountMinor) {
        throw new ApiError(422, "REFUND_EXCEEDS_CAPTURED", "Refund amount exceeds remaining refundable balance.");
      }

      const refund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          requestKey: data.requestKey,
          amountMinor: data.amountMinor,
          currency: payment.currency,
          reason: data.reason,
          actorId: actor.actorId,
          status: "REQUESTED",
        },
      });

      const isFull = alreadyReserved + data.amountMinor === payment.amountMinor;
      await tx.order.update({
        where: { id: payment.intent.orderId },
        data: { paymentStatus: isFull ? "REFUNDED" : "PARTIALLY_REFUNDED" },
      });
      if (isFull) {
        await reverseOrderCoins(tx, payment.intent.orderId, actor.actorId, `Reversed on full refund: ${data.reason}`);
        await reverseOrderPromotions(tx, payment.intent.orderId);
      }

      await recordActivity(
        tx,
        {
          actorId: actor.actorId,
          actorName: actor.actorName,
          sessionId: actor.sessionId,
          ipAddress: clientIp(request),
          action: "request_refund",
          module: "refunds",
          entityId: refund.id,
          approvalStatus: "approved",
          reason: data.reason,
          requestId: randomUUID(),
        },
        { refundableRemainingMinor: payment.amountMinor - alreadyReserved },
        { refundAmountMinor: data.amountMinor, status: refund.status },
      );

      return { replayed: false, refund, payment };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  // Dispatch to Razorpay after commit when live/sandbox keys are configured.
  if (!reserved.replayed && reserved.payment?.providerPaymentId && isRazorpayConfigured()) {
    try {
      const rzpRefund = await createRazorpayRefund({
        paymentId: reserved.payment.providerPaymentId,
        amountMinor: data.amountMinor,
        notes: { reason: data.reason },
      });
      await db.refund.update({
        where: { id: reserved.refund.id },
        data: { providerRefundId: rzpRefund.id, status: rzpRefund.status === "processed" ? "COMPLETED" : "PROCESSING" },
      });
    } catch {
      await db.refund.update({ where: { id: reserved.refund.id }, data: { status: "PROCESSING" } });
    }
  }

  response.status(reserved.replayed ? 200 : 201).json(reserved.refund);
});
