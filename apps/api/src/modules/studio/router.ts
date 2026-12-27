import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Router } from "express";
import sharp from "sharp";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { privateUploadRoot, resolveSafePrivatePath } from "../../lib/storage.js";
import { requireAuth, requireCsrf } from "../access/staff-session.js";
import { createRateLimit } from "../auth/rate-limit.js";
import { evaluatePrintQuality } from "../catalogue/shared.js";
import { activeAiProviderName, applyLocalSharpEdit, composeCollageLocalSharp, generateWithOpenAi, isAiProviderConfigured } from "./provider.js";
import { BACKGROUND_PRESETS, EXAMPLE_PROMPTS, STUDIO_PRODUCT_TYPES, checkPromptSafety, ensureStudioConfig } from "./shared.js";

export const studioRouter = Router();

studioRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const generateRateLimit = createRateLimit({ windowMs: 60_000, max: 12, keyPrefix: "ai-generate" });

const safeFilePath = resolveSafePrivatePath;

studioRouter.get("/studio/config", async (request, response) => {
  void request;
  const config = await db.$transaction((tx) => ensureStudioConfig(tx));
  response.json({
    productTypes: STUDIO_PRODUCT_TYPES,
    examplePrompts: EXAMPLE_PROMPTS,
    backgroundPresets: BACKGROUND_PRESETS,
    enabledOps: config.enabledOps,
    styles: config.styles,
    templates: config.templates,
    maxPerUserDay: config.maxPerUserDay,
    safetyEnabled: config.safetyEnabled,
    provider: activeAiProviderName(),
    liveAiConfigured: isAiProviderConfigured(),
    localEditingReady: true,
    capabilities: {
      crop_resize: { available: true, mode: "local_sharp" },
      enhance: { available: true, mode: "local_sharp" },
      collage: { available: true, mode: "local_sharp" },
      text_to_image: { available: isAiProviderConfigured(), mode: "openai" },
      image_to_image: { available: isAiProviderConfigured(), mode: "openai" },
      background_removal: { available: true, mode: isAiProviderConfigured() ? "openai_or_local_sharp_alpha" : "local_sharp_alpha" },
      background_replacement: { available: true, mode: isAiProviderConfigured() ? "openai_or_local_sharp_alpha" : "local_sharp_alpha" },
    },
  });
});

studioRouter.get("/studio/history", async (request, response) => {
  const session = await requireAuth(request);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [requests, designs, usedToday, config] = await Promise.all([
    db.aiGenerationRequest.findMany({
      where: { userId: session.actorId },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    db.generatedDesign.findMany({
      where: { userId: session.actorId, status: "SAVED" },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    db.aiGenerationRequest.count({
      where: { userId: session.actorId, createdAt: { gte: startOfDay } },
    }),
    db.$transaction((tx) => ensureStudioConfig(tx)),
  ]);

  response.json({
    requests,
    designs: designs.map((d) => ({ ...d, previewUrl: `/api/v1/studio/designs/${d.id}/file` })),
    quota: { usedToday, limitToday: config.maxPerUserDay, remainingToday: Math.max(0, config.maxPerUserDay - usedToday) },
  });
});

const generateSchema = z
  .object({
    productType: z.string().trim().min(1).max(60),
    operation: z.enum(["crop_resize", "enhance", "collage", "text_to_image", "image_to_image", "background_removal", "background_replacement"]),
    prompt: z.string().trim().max(500).default(""),
    style: z.string().trim().min(1).max(80),
    templateId: z.string().trim().max(60).nullable().optional(),
    inputUploadId: uuidSchema.nullable().optional(),
    inputUploadIds: z.array(uuidSchema).max(4).optional(),
    consentAccepted: z.boolean().default(false),
    variantId: uuidSchema.nullable().optional(),
    edit: z
      .object({
        brightness: z.number().min(0.6).max(1.5).default(1),
        contrast: z.number().min(0.7).max(1.4).default(1),
        saturation: z.number().min(0.5).max(1.5).default(1),
        rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
        denoise: z.boolean().default(false),
        zoom: z.number().min(1).max(3).default(1),
        aspectRatio: z.enum(["original", "1:1", "4:5", "3:2", "16:9"]).default("original"),
        bgColour: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#F4EFE8"),
        customText: z.string().trim().max(120).default(""),
        fontFamily: z.enum(["Playfair Display", "Inter", "Georgia"]).default("Playfair Display"),
        textColour: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#171717"),
      })
      .default({
        brightness: 1,
        contrast: 1,
        saturation: 1,
        rotation: 0,
        denoise: false,
        zoom: 1,
        aspectRatio: "original",
        bgColour: "#F4EFE8",
        customText: "",
        fontFamily: "Playfair Display",
        textColour: "#171717",
      }),
  })
  .strict();

studioRouter.post("/studio/generate", generateRateLimit, async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const idempotencyKey = z.string().trim().min(8).max(120).parse(request.get("Idempotency-Key"));
  const data = generateSchema.parse(request.body);

  const productMeta = STUDIO_PRODUCT_TYPES.find((p) => p.key === data.productType);
  if (!productMeta) throw new ApiError(422, "INVALID_PRODUCT_TYPE", "Select a supported product type.");

  const config = await db.$transaction((tx) => ensureStudioConfig(tx));
  if (!config.enabledOps.includes(data.operation)) {
    throw new ApiError(422, "OPERATION_DISABLED", "This studio operation is currently disabled by studio settings.");
  }

  const hasUploads = Boolean(data.inputUploadId || (data.inputUploadIds && data.inputUploadIds.length > 0));
  if (hasUploads && !data.consentAccepted) {
    throw new ApiError(422, "CONSENT_REQUIRED", "Confirm permission to process your uploaded photograph.");
  }

  if (config.safetyEnabled && data.prompt) {
    const safety = checkPromptSafety(data.prompt);
    if (!safety.safe) {
      throw new ApiError(422, "CONTENT_POLICY_VIOLATION", safety.reason ?? "Prompt rejected by safety policy.");
    }
  }

  // Idempotency replay
  const existing = await db.aiGenerationRequest.findUnique({
    where: { userId_idempotencyKey: { userId: session.actorId, idempotencyKey } },
    include: { designs: true },
  });
  if (existing) {
    response.status(existing.status === "COMPLETED" ? 200 : 503).json({
      request: existing,
      design: existing.designs[0] ? { ...existing.designs[0], previewUrl: `/api/v1/studio/designs/${existing.designs[0].id}/file` } : null,
      replayed: true,
    });
    return;
  }

  // Enforce daily quotas
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [userToday, globalToday] = await Promise.all([
    db.aiGenerationRequest.count({ where: { userId: session.actorId, createdAt: { gte: startOfDay } } }),
    db.aiGenerationRequest.count({ where: { createdAt: { gte: startOfDay } } }),
  ]);
  if (userToday >= config.maxPerUserDay) {
    throw new ApiError(429, "USER_QUOTA_EXCEEDED", `Daily studio limit reached (${config.maxPerUserDay}/day).`);
  }
  if (globalToday >= config.maxGlobalDay) {
    throw new ApiError(429, "SYSTEM_QUOTA_EXCEEDED", "Studio daily capacity reached. Please try again tomorrow.");
  }

  const isLocal =
    data.operation === "crop_resize" ||
    data.operation === "enhance" ||
    data.operation === "collage" ||
    data.operation === "background_removal" ||
    data.operation === "background_replacement";
  const reqRecord = await db.aiGenerationRequest.create({
    data: {
      userId: session.actorId,
      productType: data.productType,
      operation: data.operation,
      prompt: data.prompt,
      style: data.style,
      templateId: data.templateId ?? null,
      inputUploadId: data.inputUploadId ?? data.inputUploadIds?.[0] ?? null,
      consentAcceptedAt: data.consentAccepted ? new Date() : null,
      status: "PROCESSING",
      provider: isLocal ? (data.operation === "background_removal" || data.operation === "background_replacement" ? "local_sharp_alpha" : "local_sharp") : activeAiProviderName(),
      idempotencyKey,
    },
  });

  // External AI operations require configured credentials; NEVER fake an AI image!
  if (!isLocal && !isAiProviderConfigured()) {
    const failed = await db.aiGenerationRequest.update({
      where: { id: reqRecord.id },
      data: {
        status: "FAILED",
        errorCode: "AI_PROVIDER_NOT_CONFIGURED",
        errorMessage: "Live AI generation awaits OPENAI_API_KEY configuration. Local crop, resize and photo enhancement are available now.",
        completedAt: new Date(),
      },
    });
    response.status(503).json({
      error: {
        code: "AI_PROVIDER_NOT_CONFIGURED",
        message: failed.errorMessage,
      },
      request: failed,
    });
    return;
  }

  let output: { buffer: Buffer; mimeType: string; widthPx: number; heightPx: number };
  try {
    if (data.operation === "collage") {
      const ids = [...new Set([...(data.inputUploadIds ?? []), ...(data.inputUploadId ? [data.inputUploadId] : [])])].slice(0, 4);
      if (ids.length < 2) {
        throw new ApiError(422, "COLLAGE_REQUIRES_MULTIPLE_PHOTOS", "Upload at least 2 photographs (up to 4) to compose a collage.");
      }
      const buffers: Buffer[] = [];
      for (const uid of ids) {
        const up = found(
          await db.customerUpload.findFirst({ where: { id: uid, userId: session.actorId, validationStatus: "READY" } }),
          "One of the uploaded photographs was not found.",
        );
        buffers.push(await readFile(safeFilePath(up.storageKey)));
      }
      output = await composeCollageLocalSharp({
        buffers,
        canvasWidth: productMeta.reqWidthPx,
        canvasHeight: productMeta.reqHeightPx,
        bgColour: data.edit.bgColour,
      });
    } else if (isLocal) {
      if (!data.inputUploadId) {
        throw new ApiError(422, "UPLOAD_REQUIRED", "Upload a photograph before applying this studio operation.");
      }
      const upload = found(
        await db.customerUpload.findFirst({
          where: { id: data.inputUploadId, userId: session.actorId, validationStatus: "READY" },
        }),
        "Uploaded photograph not found.",
      );
      const inputBuffer = await readFile(safeFilePath(upload.storageKey));
      output = await applyLocalSharpEdit({
        inputBuffer,
        operation: data.operation as "crop_resize" | "enhance" | "background_removal" | "background_replacement",
        brightness: data.edit.brightness,
        contrast: data.edit.contrast,
        saturation: data.edit.saturation,
        rotation: data.edit.rotation,
        denoise: data.edit.denoise,
        zoom: data.edit.zoom,
        aspectRatio: data.edit.aspectRatio,
        bgColour: data.edit.bgColour,
      });
    } else {
      const composedPrompt = `${data.prompt || productMeta.label}. Style: ${data.style}. Product format: ${productMeta.label}. Luxury editorial photography aesthetic, no watermarks or gibberish text.`;
      let inputImageBuffer: Buffer | undefined;
      if (data.operation === "image_to_image" && data.inputUploadId) {
        const upload = found(
          await db.customerUpload.findFirst({
            where: { id: data.inputUploadId, userId: session.actorId, validationStatus: "READY" },
          }),
          "Uploaded photograph not found.",
        );
        inputImageBuffer = await readFile(safeFilePath(upload.storageKey));
      }
      output = await generateWithOpenAi({ prompt: composedPrompt, inputImageBuffer });
    }
  } catch (err) {
    const message = err instanceof ApiError ? err.message : "Generation could not be completed. Please retry.";
    const code = err instanceof ApiError ? err.code : "GENERATION_FAILED";
    await db.aiGenerationRequest.update({
      where: { id: reqRecord.id },
      data: { status: "FAILED", errorCode: code, errorMessage: message, completedAt: new Date() },
    });
    throw err instanceof ApiError ? err : new ApiError(502, code, message);
  }

  // Save privately outside public web root.
  const storageKey = `studio_${randomUUID()}.png`;
  await mkdir(privateUploadRoot(), { recursive: true });
  await writeFile(safeFilePath(storageKey), output.buffer, { flag: "wx" });

  let reqW: number = productMeta.reqWidthPx;
  let reqH: number = productMeta.reqHeightPx;
  if (data.variantId) {
    const variant = await db.productVariant.findUnique({ where: { id: data.variantId } });
    if (variant?.printWidthPx && variant?.printHeightPx) {
      reqW = variant.printWidthPx;
      reqH = variant.printHeightPx;
    }
  }

  const meta = await sharp(output.buffer).metadata();
  const printCheck = evaluatePrintQuality({
    requiredWidthPx: reqW,
    requiredHeightPx: reqH,
    uploadWidthPx: meta.width ?? output.widthPx,
    uploadHeightPx: meta.height ?? output.heightPx,
    zoom: 1,
    requiresPhoto: true,
  });

  const [doneReq, design] = await db.$transaction([
    db.aiGenerationRequest.update({
      where: { id: reqRecord.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    }),
    db.generatedDesign.create({
      data: {
        userId: session.actorId,
        requestId: reqRecord.id,
        title: `${productMeta.label} · ${data.style}`,
        productType: data.productType,
        variantId: data.variantId ?? null,
        storageKey,
        mimeType: output.mimeType,
        sizeBytes: output.buffer.length,
        widthPx: meta.width ?? output.widthPx,
        heightPx: meta.height ?? output.heightPx,
        editJson: data.edit,
        printCheckStatus: printCheck.status,
        printCheckNotes: printCheck.notes,
        printCheckDetails: printCheck.details,
      },
    }),
  ]);

  response.status(201).json({
    request: doneReq,
    design: { ...design, previewUrl: `/api/v1/studio/designs/${design.id}/file` },
    replayed: false,
  });
});

studioRouter.post("/studio/designs/:id/validate", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const designId = uuidSchema.parse(request.params.id);
  const body = z.object({ variantId: uuidSchema.nullable().optional() }).strict().parse(request.body ?? {});
  const design = found(
    await db.generatedDesign.findFirst({ where: { id: designId, userId: session.actorId } }),
    "Design not found.",
  );
  const productMeta = STUDIO_PRODUCT_TYPES.find((p) => p.key === design.productType);
  let reqW: number = productMeta?.reqWidthPx ?? 1200;
  let reqH: number = productMeta?.reqHeightPx ?? 1200;
  const targetVariantId = body.variantId ?? design.variantId;
  if (targetVariantId) {
    const variant = await db.productVariant.findUnique({ where: { id: targetVariantId } });
    if (variant?.printWidthPx && variant?.printHeightPx) {
      reqW = variant.printWidthPx;
      reqH = variant.printHeightPx;
    }
  }
  const printCheck = evaluatePrintQuality({
    requiredWidthPx: reqW,
    requiredHeightPx: reqH,
    uploadWidthPx: design.widthPx,
    uploadHeightPx: design.heightPx,
    zoom: 1,
    requiresPhoto: true,
  });
  const updated = await db.generatedDesign.update({
    where: { id: design.id },
    data: {
      variantId: targetVariantId ?? null,
      printCheckStatus: printCheck.status,
      printCheckNotes: printCheck.notes,
      printCheckDetails: printCheck.details,
    },
  });
  response.json({ ...updated, previewUrl: `/api/v1/studio/designs/${updated.id}/file` });
});

studioRouter.get("/studio/designs/:id/file", async (request, response) => {
  const session = await requireAuth(request);
  const designId = uuidSchema.parse(request.params.id);
  const isDownload = request.query.download === "1";
  const isStaff = session.permissions.includes("studio.activity.read");
  const design = found(
    await db.generatedDesign.findFirst({
      where: isStaff ? { id: designId } : { id: designId, userId: session.actorId },
      select: { storageKey: true, mimeType: true, title: true, printCheckStatus: true },
    }),
    "Design not found.",
  );

  const bytes = await readFile(safeFilePath(design.storageKey));
  const safeName = design.title.replace(/[^\w.-]+/g, "_");
  const prefix = isDownload && design.printCheckStatus !== "PASSED" ? "PREVIEW-ONLY_" : "";
  response
    .set("Cache-Control", "private, no-store")
    .set("X-Content-Type-Options", "nosniff")
    .set("Content-Type", design.mimeType)
    .set("Content-Disposition", `${isDownload ? "attachment" : "inline"}; filename="${prefix}${safeName}.png"`)
    .send(bytes);
});

studioRouter.delete("/studio/designs/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const designId = uuidSchema.parse(request.params.id);
  found(
    await db.generatedDesign.findFirst({ where: { id: designId, userId: session.actorId } }),
    "Design not found.",
  );
  await db.generatedDesign.update({ where: { id: designId }, data: { status: "ARCHIVED" } });
  response.status(204).end();
});
