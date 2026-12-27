import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp, emailSchema } from "../auth/security.js";
import { enqueueNotification } from "../notifications/service.js";
import {
  DEFAULT_SLOTS,
  advancePercent,
  ensureDefaultResource,
  generateBookingNumber,
  releaseExpiredBookingHolds,
} from "./shared.js";

export const bookingsManagement = Router();

bookingsManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/);
const reasonSchema = z.string().trim().min(3).max(300);

bookingsManagement.get("/booking-resources", async (request, response) => {
  await requirePermission(request, "booking.manage");
  await ensureDefaultResource(db);
  const items = await db.bookingResource.findMany({ orderBy: { code: "asc" } });
  response.json({ items });
});

bookingsManagement.post("/booking-availability", async (request, response) => {
  const actor = await requirePermission(request, "booking.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      slotDate: dateSchema,
      startTime: timeSchema,
      isBlocked: z.boolean(),
      reason: z.string().trim().max(240).optional(),
    })
    .strict()
    .parse(request.body);
  const slotDef = DEFAULT_SLOTS.find((s) => s.startTime === data.startTime);
  if (!slotDef) throw new ApiError(422, "INVALID_SLOT", "Unsupported slot start time.");

  const record = await db.$transaction(async (tx) => {
    const resource = await ensureDefaultResource(tx);
    const before = await tx.bookingAvailability.findUnique({
      where: { resourceId_slotDate_startTime: { resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime } },
    });
    const next = await tx.bookingAvailability.upsert({
      where: { resourceId_slotDate_startTime: { resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime } },
      update: { isBlocked: data.isBlocked, reason: data.reason ?? null },
      create: {
        resourceId: resource.id,
        slotDate: data.slotDate,
        startTime: slotDef.startTime,
        endTime: slotDef.endTime,
        isBlocked: data.isBlocked,
        reason: data.reason ?? null,
      },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: data.isBlocked ? "block_slot" : "open_slot",
        module: "booking-availability",
        entityId: next.id,
        approvalStatus: null,
        reason: data.reason ?? (data.isBlocked ? "Slot blocked by staff" : "Slot opened by staff"),
        requestId: randomUUID(),
      },
      before,
      next,
    );
    return next;
  });

  response.json(record);
});

bookingsManagement.get("/bookings", async (request, response) => {
  await requirePermission(request, "booking.manage");
  const query = z
    .object({
      search: z.string().trim().max(120).optional(),
      status: z.enum(["PENDING_HOLD", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED"]).optional(),
      paymentStatus: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"]).optional(),
      serviceSlug: z.string().trim().max(90).optional(),
      from: dateSchema.optional(),
      to: dateSchema.optional(),
    })
    .parse(request.query);

  const items = await db.booking.findMany({
    where: {
      ...(query.status ? { bookingStatus: query.status } : {}),
      ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
      ...(query.serviceSlug ? { service: { slug: query.serviceSlug } } : {}),
      ...(query.from || query.to
        ? { slotDate: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
        : {}),
      ...(query.search
        ? {
            OR: [
              { bookingNumber: { contains: query.search, mode: "insensitive" } },
              { customerName: { contains: query.search, mode: "insensitive" } },
              { customerEmail: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ slotDate: "asc" }, { startTime: "asc" }],
    take: 100,
    include: {
      service: { select: { slug: true, title: true } },
      package: { select: { slug: true, title: true } },
      payments: true,
    },
  });
  response.json({ items });
});

bookingsManagement.post("/bookings/offline", async (request, response) => {
  const actor = await requirePermission(request, "booking.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      serviceId: uuidSchema,
      packageId: uuidSchema,
      slotDate: dateSchema,
      startTime: timeSchema,
      eventLocation: z.string().trim().min(3).max(240),
      requirements: z.string().trim().max(2000).default(""),
      customerName: z.string().trim().min(2).max(120),
      customerEmail: emailSchema,
      customerPhone: z.string().trim().min(7).max(20),
      paidMinor: z.number().int().min(0).default(0),
      reason: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const slotDef = DEFAULT_SLOTS.find((s) => s.startTime === data.startTime);
  if (!slotDef) throw new ApiError(422, "INVALID_SLOT", "Invalid slot start time.");

  let created;
  try {
    created = await db.$transaction(
      async (tx) => {
        await releaseExpiredBookingHolds(tx);
        const resource = await ensureDefaultResource(tx);
        const blocked = await tx.bookingAvailability.findUnique({
          where: { resourceId_slotDate_startTime: { resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime } },
        });
        if (blocked?.isBlocked) throw new ApiError(409, "SLOT_BLOCKED", "Slot is blocked.");
        const pkg = found(
          await tx.servicePackage.findFirst({ where: { id: data.packageId, serviceId: data.serviceId } }),
          "Package not found.",
        );
        const totalMinor = pkg.amountMinor ?? 0;
        const advanceDueMinor = Math.round((totalMinor * advancePercent()) / 100);
        const booking = await tx.booking.create({
          data: {
            bookingNumber: generateBookingNumber(),
            userId: null,
            serviceId: data.serviceId,
            packageId: data.packageId,
            resourceId: resource.id,
            slotDate: data.slotDate,
            startTime: slotDef.startTime,
            endTime: slotDef.endTime,
            eventLocation: data.eventLocation,
            requirements: data.requirements,
            customerName: data.customerName,
            customerEmail: data.customerEmail,
            customerPhone: data.customerPhone,
            source: "OFFLINE",
            bookingStatus: "CONFIRMED",
            paymentMode: data.paidMinor >= totalMinor ? "FULL" : "ADVANCE",
            paymentStatus: totalMinor > 0 && data.paidMinor >= totalMinor ? "PAID" : "PENDING",
            packageSnapshot: { slug: pkg.slug, title: pkg.title, amountMinor: pkg.amountMinor, currency: pkg.currency },
            addOnsSnapshot: [],
            referenceUploadIds: [],
            subtotalMinor: totalMinor,
            advanceDueMinor,
            totalMinor,
            paidMinor: data.paidMinor,
            currency: pkg.currency ?? "INR",
            idempotencyKey: `offline_${randomUUID()}`,
          },
        });
        await tx.bookingAllocation.create({
          data: { bookingId: booking.id, resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime, endTime: slotDef.endTime, status: "CONFIRMED" },
        });
        if (data.paidMinor > 0) {
          await tx.bookingPayment.create({
            data: { bookingId: booking.id, kind: "PAYMENT", provider: "OFFLINE", amountMinor: data.paidMinor, currency: pkg.currency ?? "INR", status: "CAPTURED", note: data.reason, recordedById: actor.actorId },
          });
        }
        await recordActivity(
          tx,
          { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "create_offline", module: "bookings", entityId: booking.id, approvalStatus: "approved", reason: data.reason, requestId: randomUUID() },
          null,
          { bookingNumber: booking.bookingNumber, slotDate: booking.slotDate, startTime: booking.startTime, source: "OFFLINE" },
        );
        return booking;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
      throw new ApiError(409, "SLOT_UNAVAILABLE", "This slot already has an active booking.");
    }
    throw error;
  }

  response.status(201).json(created);
});

bookingsManagement.post("/bookings/:id/approve", async (request, response) => {
  const actor = await requirePermission(request, "booking.approve");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const bookingId = uuidSchema.parse(request.params.id);
  const { reason } = z.object({ reason: reasonSchema }).strict().parse(request.body);

  const updated = await db.$transaction(
    async (tx) => {
      const before = found(await tx.booking.findUnique({ where: { id: bookingId } }), "Booking not found.");
      if (!["PENDING_APPROVAL", "PENDING_HOLD"].includes(before.bookingStatus)) {
        throw new ApiError(409, "INVALID_TRANSITION", `Cannot approve a booking in status ${before.bookingStatus}.`);
      }
      // Revalidate slot availability before confirmation.
      const blocked = await tx.bookingAvailability.findUnique({
        where: { resourceId_slotDate_startTime: { resourceId: before.resourceId, slotDate: before.slotDate, startTime: before.startTime } },
      });
      if (blocked?.isBlocked) {
        throw new ApiError(409, "SLOT_BLOCKED", blocked.reason ?? "This slot is currently blocked.");
      }
      const conflict = await tx.bookingAllocation.findFirst({
        where: {
          resourceId: before.resourceId,
          slotDate: before.slotDate,
          startTime: before.startTime,
          status: "CONFIRMED",
          bookingId: { not: bookingId },
        },
      });
      if (conflict) {
        throw new ApiError(409, "SLOT_UNAVAILABLE", "Another confirmed booking already holds this slot.");
      }

      await tx.bookingAllocation.updateMany({ where: { bookingId }, data: { status: "CONFIRMED", expiresAt: null } });
      const next = await tx.booking.update({ where: { id: bookingId }, data: { bookingStatus: "CONFIRMED", holdExpiresAt: null } });
      await enqueueNotification(tx, {
        userId: before.userId,
        recipient: before.customerEmail,
        template: "booking_approved",
        channel: "IN_APP",
        vars: { bookingNumber: before.bookingNumber, date: before.slotDate, slot: `${before.startTime}–${before.endTime}` },
        idempotencyKey: `booking-approved:${bookingId}:IN_APP`,
      });
      await enqueueNotification(tx, {
        userId: before.userId,
        recipient: before.customerEmail,
        template: "booking_approved",
        channel: "EMAIL",
        vars: { bookingNumber: before.bookingNumber, date: before.slotDate, slot: `${before.startTime}–${before.endTime}` },
        idempotencyKey: `booking-approved:${bookingId}:EMAIL`,
      });
      await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "approve", module: "bookings", entityId: bookingId, approvalStatus: "approved", reason, requestId: randomUUID() }, { bookingStatus: before.bookingStatus }, { bookingStatus: next.bookingStatus });
      return next;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(updated);
});

bookingsManagement.post("/bookings/:id/reject", async (request, response) => {
  const actor = await requirePermission(request, "booking.approve");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const bookingId = uuidSchema.parse(request.params.id);
  const { reason } = z.object({ reason: reasonSchema }).strict().parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.booking.findUnique({ where: { id: bookingId } }), "Booking not found.");
    if (!["PENDING_APPROVAL", "PENDING_HOLD"].includes(before.bookingStatus)) {
      throw new ApiError(409, "INVALID_TRANSITION", `Cannot reject a booking in status ${before.bookingStatus}.`);
    }
    await tx.bookingAllocation.updateMany({ where: { bookingId }, data: { status: "RELEASED" } });
    const next = await tx.booking.update({ where: { id: bookingId }, data: { bookingStatus: "REJECTED" } });
    await enqueueNotification(tx, {
      userId: before.userId,
      recipient: before.customerEmail,
      template: "booking_rejected",
      channel: "IN_APP",
      vars: { bookingNumber: before.bookingNumber, reason },
      idempotencyKey: `booking-rejected:${bookingId}:IN_APP`,
    });
    await enqueueNotification(tx, {
      userId: before.userId,
      recipient: before.customerEmail,
      template: "booking_rejected",
      channel: "EMAIL",
      vars: { bookingNumber: before.bookingNumber, reason },
      idempotencyKey: `booking-rejected:${bookingId}:EMAIL`,
    });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "reject", module: "bookings", entityId: bookingId, approvalStatus: "rejected", reason, requestId: randomUUID() }, { bookingStatus: before.bookingStatus }, { bookingStatus: next.bookingStatus });
    return next;
  });

  response.json(updated);
});

bookingsManagement.post("/bookings/:id/status", async (request, response) => {
  const actor = await requirePermission(request, "booking.approve");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const bookingId = uuidSchema.parse(request.params.id);
  const { status: targetStatus, reason } = z
    .object({ status: z.enum(["COMPLETED", "CANCELLED"]), reason: reasonSchema })
    .strict()
    .parse(request.body);

  const allowedFrom: Record<"COMPLETED" | "CANCELLED", string[]> = {
    COMPLETED: ["CONFIRMED"],
    CANCELLED: ["PENDING_HOLD", "PENDING_APPROVAL", "CONFIRMED"],
  };

  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.booking.findUnique({ where: { id: bookingId } }), "Booking not found.");
    if (!allowedFrom[targetStatus].includes(before.bookingStatus)) {
      throw new ApiError(409, "INVALID_TRANSITION", `Cannot transition booking from ${before.bookingStatus} to ${targetStatus}.`);
    }
    if (targetStatus === "CANCELLED") {
      await tx.bookingAllocation.updateMany({ where: { bookingId }, data: { status: "RELEASED" } });
    }
    const next = await tx.booking.update({ where: { id: bookingId }, data: { bookingStatus: targetStatus } });
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: `status_${targetStatus.toLowerCase()}`, module: "bookings", entityId: bookingId, approvalStatus: "approved", reason, requestId: randomUUID() },
      { bookingStatus: before.bookingStatus },
      { bookingStatus: next.bookingStatus },
    );
    return next;
  });

  response.json(updated);
});

bookingsManagement.post("/bookings/:id/payments/record", async (request, response) => {
  const actor = await requirePermission(request, "booking.approve");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const bookingId = uuidSchema.parse(request.params.id);
  const data = z
    .object({
      kind: z.enum(["PAYMENT", "REFUND"]),
      amountMinor: z.number().int().min(1).max(100_000_000),
      note: reasonSchema,
    })
    .strict()
    .parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.booking.findUnique({ where: { id: bookingId } }), "Booking not found.");
    if (data.kind === "REFUND" && data.amountMinor > before.paidMinor) {
      throw new ApiError(422, "REFUND_EXCEEDS_PAID", "Refund exceeds recorded paid amount.");
    }
    await tx.bookingPayment.create({
      data: { bookingId, kind: data.kind, provider: "OFFLINE", amountMinor: data.amountMinor, currency: before.currency, status: data.kind === "PAYMENT" ? "CAPTURED" : "REFUNDED", note: data.note, recordedById: actor.actorId },
    });
    const paidMinor = data.kind === "PAYMENT" ? before.paidMinor + data.amountMinor : before.paidMinor - data.amountMinor;
    const paymentStatus = data.kind === "REFUND" && paidMinor === 0 ? "REFUNDED" : before.totalMinor > 0 && paidMinor >= before.totalMinor ? "PAID" : "PENDING";
    const next = await tx.booking.update({ where: { id: bookingId }, data: { paidMinor, paymentStatus } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: data.kind === "PAYMENT" ? "record_payment" : "record_refund", module: "bookings", entityId: bookingId, approvalStatus: "approved", reason: data.note, requestId: randomUUID() }, { paidMinor: before.paidMinor, paymentStatus: before.paymentStatus }, { paidMinor: next.paidMinor, paymentStatus: next.paymentStatus });
    return next;
  });

  response.json(updated);
});

bookingsManagement.get("/enquiries", async (request, response) => {
  await requirePermission(request, "booking.manage");
  const items = await db.bookingEnquiry.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  response.json({ items });
});

bookingsManagement.patch("/enquiries/:id", async (request, response) => {
  const actor = await requirePermission(request, "booking.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const enquiryId = uuidSchema.parse(request.params.id);
  const data = z.object({ status: z.enum(["OPEN", "IN_REVIEW", "CLOSED"]), staffNote: z.string().trim().max(500).optional() }).strict().parse(request.body);
  const next = await db.$transaction(async (tx) => {
    const before = found(await tx.bookingEnquiry.findUnique({ where: { id: enquiryId } }), "Enquiry not found.");
    const row = await tx.bookingEnquiry.update({ where: { id: enquiryId }, data: { status: data.status, staffNote: data.staffNote ?? before.staffNote } });
    await recordActivity(tx, { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_enquiry", module: "booking-enquiries", entityId: enquiryId, approvalStatus: null, reason: data.staffNote ?? `Set enquiry status to ${data.status}`, requestId: randomUUID() }, { status: before.status }, { status: row.status });
    return row;
  });
  response.json(next);
});
