import { Prisma } from "@prisma/client";
import { Router } from "express";
import { db } from "../../db.js";
import { settleIntentPaid } from "./cart-checkout-router.js";
import { verifyRazorpayWebhookSignature } from "./razorpay.js";

export const webhookRouter = Router();

webhookRouter.post("/razorpay", async (request, response) => {
  const rawBody = Buffer.isBuffer(request.body) ? request.body : Buffer.from([]);
  const signature = request.get("x-razorpay-signature");
  const eventId = request.get("x-razorpay-event-id") ?? `rzp_${rawBody.length}_${signature?.slice(0, 24) ?? "none"}`;

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    await db.providerEvent.create({
      data: {
        provider: "RAZORPAY",
        eventId: `invalid_${eventId}_${Date.now()}`,
        eventType: "signature_invalid",
        signatureValid: false,
        processedState: "REJECTED",
      },
    }).catch(() => {});
    response.status(400).json({ error: { code: "INVALID_SIGNATURE", message: "Webhook signature verification failed." } });
    return;
  }

  let parsed: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          method?: string;
          error_description?: string;
        };
      };
    };
  };
  try {
    parsed = JSON.parse(rawBody.toString("utf8"));
  } catch {
    response.status(400).json({ error: { code: "INVALID_PAYLOAD", message: "Malformed webhook JSON." } });
    return;
  }

  const eventType = parsed.event ?? "unknown";
  const payment = parsed.payload?.payment?.entity;

  // Idempotent deduplication by (provider, eventId).
  try {
    await db.providerEvent.create({
      data: {
        provider: "RAZORPAY",
        eventId,
        eventType,
        targetReference: payment?.order_id ?? null,
        signatureValid: true,
        processedState: "RECEIVED",
        metadata: payment?.id ? { paymentId: payment.id, orderId: payment.order_id } : undefined,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      response.status(200).json({ received: true, duplicate: true });
      return;
    }
    throw error;
  }

  if (payment?.order_id && payment?.id) {
    const intent = await db.paymentIntent.findUnique({ where: { providerOrderId: payment.order_id } });
    if (intent) {
      if (eventType === "payment.captured" && payment.amount === intent.amountMinor && payment.currency === intent.currency) {
        await db.$transaction(
          async (tx) => {
            await settleIntentPaid(tx, {
              intentId: intent.id,
              providerOrderId: payment.order_id!,
              providerPaymentId: payment.id!,
              method: payment.method ?? "RAZORPAY",
              amountMinor: payment.amount!,
              currency: payment.currency!,
              actorId: null,
            });
            await tx.providerEvent.update({
              where: { provider_eventId: { provider: "RAZORPAY", eventId } },
              data: { processedState: "PROCESSED" },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } else if (eventType === "payment.failed") {
        await db.$transaction(async (tx) => {
          await tx.payment.upsert({
            where: { providerPaymentId: payment.id! },
            update: { status: "FAILED", failureReason: payment.error_description ?? "Payment failed" },
            create: {
              intentId: intent.id,
              provider: "RAZORPAY",
              providerOrderId: payment.order_id!,
              providerPaymentId: payment.id!,
              method: payment.method ?? "RAZORPAY",
              amountMinor: payment.amount ?? intent.amountMinor,
              currency: payment.currency ?? intent.currency,
              status: "FAILED",
              failureReason: payment.error_description ?? "Payment failed",
            },
          });
          if (intent.status !== "PAID") {
            await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: "FAILED" } });
            await tx.order.update({ where: { id: intent.orderId }, data: { paymentStatus: "FAILED" } });
          }
          await tx.providerEvent.update({
            where: { provider_eventId: { provider: "RAZORPAY", eventId } },
            data: { processedState: "PROCESSED" },
          });
        });
      }
    }
  }

  response.status(200).json({ received: true, duplicate: false });
});
