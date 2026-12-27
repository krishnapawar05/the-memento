import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { ensureStudioConfig } from "./shared.js";

export const studioManagement = Router();

studioManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

studioManagement.get("/studio/settings", async (request, response) => {
  await requirePermission(request, "studio.configure");
  const config = await db.$transaction((tx) => ensureStudioConfig(tx));
  response.json(config);
});

const templateSchema = z
  .object({
    id: z.string().trim().min(2).max(60),
    label: z.string().trim().min(2).max(80),
    description: z.string().trim().min(2).max(240),
    style: z.string().trim().min(2).max(80),
  })
  .strict();

const settingsSchema = z
  .object({
    enabledOps: z.array(z.enum(["crop_resize", "enhance", "collage", "text_to_image", "image_to_image", "background_removal", "background_replacement"])).min(1),
    styles: z.array(z.string().trim().min(2).max(80)).min(1).max(30),
    templates: z.array(templateSchema).min(1).max(30).optional(),
    maxPerUserDay: z.number().int().min(1).max(500),
    maxGlobalDay: z.number().int().min(1).max(100000),
    safetyEnabled: z.boolean(),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

studioManagement.put("/studio/settings", async (request, response) => {
  const actor = await requirePermission(request, "studio.configure");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = settingsSchema.parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const before = await ensureStudioConfig(tx);
    const next = await tx.aiStudioConfig.update({
      where: { id: before.id },
      data: {
        enabledOps: data.enabledOps,
        styles: data.styles,
        ...(data.templates ? { templates: data.templates } : {}),
        maxPerUserDay: data.maxPerUserDay,
        maxGlobalDay: data.maxGlobalDay,
        safetyEnabled: data.safetyEnabled,
        updatedById: actor.actorId,
      },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_settings",
        module: "ai-studio",
        entityId: next.id,
        approvalStatus: null,
        reason: data.reason,
        requestId: randomUUID(),
      },
      before,
      next,
    );
    return next;
  });

  response.json(updated);
});

studioManagement.get("/studio/requests", async (request, response) => {
  await requirePermission(request, "studio.activity.read");
  const items = await db.aiGenerationRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      userId: true,
      productType: true,
      operation: true,
      style: true,
      status: true,
      provider: true,
      errorCode: true,
      createdAt: true,
      completedAt: true,
    },
  });
  response.json({ items });
});
