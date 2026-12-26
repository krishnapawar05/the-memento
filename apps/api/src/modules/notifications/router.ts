import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { createRateLimit } from "../auth/rate-limit.js";
import { clientIp, emailSchema } from "../auth/security.js";
import { enqueueNotification, isEmailProviderConfigured, isWhatsappProviderConfigured, processNotificationQueue } from "./service.js";
import { ALL_TEMPLATES, type NotificationTemplateKey } from "./templates.js";

export const notificationsPublicRouter = Router();
export const notificationsManagementRouter = Router();

notificationsManagementRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const newsletterLimit = createRateLimit({ windowMs: 15 * 60_000, max: 10, keyPrefix: "newsletter" });

// Real newsletter subscription & opt-out with consent timestamp.
notificationsPublicRouter.post("/newsletter/subscribe", newsletterLimit, async (request, response) => {
  const { email, source } = z
    .object({ email: emailSchema, source: z.string().trim().max(40).default("footer") })
    .strict()
    .parse(request.body);

  const sub = await db.newsletterSubscription.upsert({
    where: { email },
    update: { status: "SUBSCRIBED", unsubscribedAt: null, consentedAt: new Date(), source },
    create: { email, status: "SUBSCRIBED", source },
    select: { id: true, status: true, consentedAt: true },
  });

  response.status(201).json({
    ...sub,
    emailDispatchConfigured: isEmailProviderConfigured(),
    message: isEmailProviderConfigured()
      ? "You are subscribed to studio letters."
      : "Your email consent is saved. Outbound newsletter emails will begin once the mailing provider is connected.",
  });
});

notificationsPublicRouter.post("/newsletter/unsubscribe", newsletterLimit, async (request, response) => {
  const { email } = z.object({ email: emailSchema }).strict().parse(request.body);
  await db.newsletterSubscription.updateMany({
    where: { email },
    data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
  });
  response.json({ status: "UNSUBSCRIBED" });
});

// Admin delivery monitoring, enqueue & retry queue trigger.
notificationsManagementRouter.get("/notification-deliveries", async (request, response) => {
  await requirePermission(request, "settings.operational");
  const items = await db.notificationDelivery.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  response.json({
    providers: {
      emailConfigured: isEmailProviderConfigured(),
      whatsappConfigured: isWhatsappProviderConfigured(),
    },
    templates: ALL_TEMPLATES,
    items,
  });
});

notificationsManagementRouter.post("/notification-deliveries/enqueue", async (request, response) => {
  const actor = await requirePermission(request, "settings.operational");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = z
    .object({
      userId: z.string().uuid().nullable().optional(),
      recipient: z.string().trim().min(3).max(160),
      template: z.enum(ALL_TEMPLATES as [NotificationTemplateKey, ...NotificationTemplateKey[]]),
      channel: z.enum(["IN_APP", "EMAIL", "WHATSAPP"]),
      vars: z.record(z.union([z.string(), z.number()])).optional(),
      idempotencyKey: z.string().trim().min(6).max(120),
      reason: z.string().trim().min(3).max(300),
    })
    .strict()
    .parse(request.body);

  const result = await db.$transaction(async (tx) => {
    const res = await enqueueNotification(tx, data);
    if (!res.replayed) {
      await recordActivity(
        tx,
        { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "enqueue_notification", module: "notification-deliveries", entityId: res.delivery.id, approvalStatus: null, reason: data.reason, requestId: randomUUID() },
        null,
        { template: data.template, channel: data.channel, status: res.delivery.status },
      );
    }
    return res;
  });

  response.status(result.replayed ? 200 : 201).json(result);
});

notificationsManagementRouter.post("/notification-deliveries/process-queue", async (request, response) => {
  const actor = await requirePermission(request, "settings.operational");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const summary = await db.$transaction((tx) => processNotificationQueue(tx));
  response.json(summary);
});

notificationsManagementRouter.get("/newsletter", async (request, response) => {
  await requirePermission(request, "marketing.manage");
  const [totalSubscribed, items] = await Promise.all([
    db.newsletterSubscription.count({ where: { status: "SUBSCRIBED" } }),
    db.newsletterSubscription.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  response.json({ totalSubscribed, items });
});
