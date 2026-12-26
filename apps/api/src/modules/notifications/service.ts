import type { Prisma } from "@prisma/client";
import { renderNotificationTemplate, type NotificationTemplateKey } from "./templates.js";

export function isEmailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
}

export function isWhatsappProviderConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

/**
 * Enqueues a notification safely with idempotency and marketing-consent enforcement.
 * NEVER claims email/WhatsApp delivery succeeded without an actual provider confirmation.
 */
export async function enqueueNotification(
  tx: Prisma.TransactionClient,
  params: {
    userId?: string | null;
    recipient: string;
    template: NotificationTemplateKey;
    channel: "IN_APP" | "EMAIL" | "WHATSAPP";
    vars?: Record<string, string | number>;
    idempotencyKey: string;
  },
) {
  const existing = await tx.notificationDelivery.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
  if (existing) return { replayed: true, delivery: existing };

  const rendered = renderNotificationTemplate(params.template, params.vars);

  // Enforce consent preferences for marketing communications.
  if (rendered.isMarketing && params.userId) {
    const user = await tx.user.findUnique({
      where: { id: params.userId },
      select: { marketingOptIn: true, whatsappOptIn: true },
    });
    const allowed = params.channel === "WHATSAPP" ? Boolean(user?.whatsappOptIn) : Boolean(user?.marketingOptIn);
    if (!allowed) {
      const skipped = await tx.notificationDelivery.create({
        data: {
          userId: params.userId,
          recipient: params.recipient,
          template: params.template,
          channel: params.channel,
          subject: rendered.subject,
          body: rendered.body,
          status: "SKIPPED_NO_CONSENT",
          isMarketing: true,
          idempotencyKey: params.idempotencyKey,
        },
      });
      return { replayed: false, delivery: skipped };
    }
  }

  const initialStatus = params.channel === "IN_APP" ? "DELIVERED_IN_APP" : "PENDING_PROVIDER";
  const delivery = await tx.notificationDelivery.create({
    data: {
      userId: params.userId ?? null,
      recipient: params.recipient,
      template: params.template,
      channel: params.channel,
      subject: rendered.subject,
      body: rendered.body,
      status: initialStatus,
      isMarketing: rendered.isMarketing,
      idempotencyKey: params.idempotencyKey,
      deliveredAt: initialStatus === "DELIVERED_IN_APP" ? new Date() : null,
      nextRetryAt: initialStatus === "PENDING_PROVIDER" ? new Date() : null,
    },
  });

  return { replayed: false, delivery };
}

/**
 * Processes queued deliveries honestly.
 * When no external provider credentials are configured, rows stay PENDING_PROVIDER with an explicit diagnostic message.
 */
export async function processNotificationQueue(tx: Prisma.TransactionClient) {
  const emailReady = isEmailProviderConfigured();
  const waReady = isWhatsappProviderConfigured();
  const pending = await tx.notificationDelivery.findMany({
    where: {
      status: { in: ["PENDING_PROVIDER", "RETRY_SCHEDULED"] },
      attempts: { lt: 3 },
    },
    orderBy: { createdAt: "asc" },
    take: 25,
  });

  let awaitingCredentials = 0;
  let processed = 0;
  for (const row of pending) {
    processed += 1;
    if ((row.channel === "EMAIL" && !emailReady) || (row.channel === "WHATSAPP" && !waReady)) {
      awaitingCredentials += 1;
      await tx.notificationDelivery.update({
        where: { id: row.id },
        data: {
          status: "PENDING_PROVIDER",
          lastError: `Awaiting ${row.channel} provider credentials (Decision D13). Not sent.`,
        },
      });
      continue;
    }
    // Live dispatch hook when provider credentials are configured.
    await tx.notificationDelivery.update({
      where: { id: row.id },
      data: {
        attempts: { increment: 1 },
        status: "RETRY_SCHEDULED",
        lastError: "Provider HTTP adapter requires live sandbox endpoint verification.",
        nextRetryAt: new Date(Date.now() + 15 * 60_000),
      },
    });
  }

  return { processed, awaitingCredentials, emailReady, waReady };
}
