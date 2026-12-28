import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { Router } from "express";
import sharp from "sharp";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { privateUploadRoot, resolveSafePrivatePath } from "../../lib/storage.js";
import { requireAuth, requireCsrf } from "../access/staff-session.js";
import { evaluatePrintQuality } from "./shared.js";

export const catalogueCustomer = Router();

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const MIN_UPLOAD_DIMENSION = 200;
const MAX_UPLOAD_DIMENSION = 12000;
const ALLOWED_FORMATS: Record<string, { mime: string; ext: string }> = {
  jpeg: { mime: "image/jpeg", ext: "jpg" },
  png: { mime: "image/png", ext: "png" },
  webp: { mime: "image/webp", ext: "webp" },
};

const safeFilePath = resolveSafePrivatePath;

const uuidSchema = z.string().uuid();

// --- Wishlist ---
catalogueCustomer.get("/me/wishlist", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const rows = await db.wishlistItem.findMany({
    where: { userId: session.actorId, product: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          subtitle: true,
          fixture: true,
          customisable: true,
          category: { select: { slug: true, name: true } },
          images: {
            where: { asset: { rightsCleared: true } },
            orderBy: { position: "asc" },
            take: 1,
            select: { alt: true, asset: { select: { stem: true, alt: true, width: true, height: true, variantWidths: true } } },
          },
          variants: {
            where: { status: "PUBLISHED" },
            orderBy: { position: "asc" },
            select: { priceMinor: true, discountedPriceMinor: true, currency: true },
          },
        },
      },
    },
  });
  response.json({
    items: rows.map((row) => {
      const prices = row.product.variants.map((v) => v.discountedPriceMinor ?? v.priceMinor);
      return {
        id: row.id,
        createdAt: row.createdAt,
        product: {
          id: row.product.id,
          slug: row.product.slug,
          name: row.product.name,
          subtitle: row.product.subtitle,
          fixture: row.product.fixture,
          customisable: row.product.customisable,
          category: row.product.category,
          image: row.product.images[0] ?? null,
          minPriceMinor: prices.length ? Math.min(...prices) : null,
          currency: row.product.variants[0]?.currency ?? "INR",
        },
      };
    }),
  });
});

catalogueCustomer.put("/me/wishlist/:productId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const productId = uuidSchema.parse(request.params.productId);
  found(
    await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, select: { id: true } }),
    "Product not found.",
  );
  const item = await db.wishlistItem.upsert({
    where: { userId_productId: { userId: session.actorId, productId } },
    update: {},
    create: { userId: session.actorId, productId },
  });
  response.json({ saved: true, id: item.id, productId });
});

catalogueCustomer.delete("/me/wishlist/:productId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const productId = uuidSchema.parse(request.params.productId);
  await db.wishlistItem.deleteMany({ where: { userId: session.actorId, productId } });
  response.status(204).end();
});

// --- Recently viewed ---
catalogueCustomer.get("/me/recently-viewed", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const rows = await db.recentlyViewed.findMany({
    where: { userId: session.actorId, product: { status: "PUBLISHED" } },
    orderBy: { viewedAt: "desc" },
    take: 8,
    select: {
      viewedAt: true,
      product: {
        select: {
          id: true,
          slug: true,
          name: true,
          subtitle: true,
          fixture: true,
          category: { select: { slug: true, name: true } },
          images: {
            where: { asset: { rightsCleared: true } },
            orderBy: { position: "asc" },
            take: 1,
            select: { alt: true, asset: { select: { stem: true, alt: true, width: true, height: true, variantWidths: true } } },
          },
          variants: {
            where: { status: "PUBLISHED" },
            orderBy: { position: "asc" },
            select: { priceMinor: true, discountedPriceMinor: true, currency: true },
          },
        },
      },
    },
  });
  response.json({
    items: rows.map((row) => {
      const prices = row.product.variants.map((v) => v.discountedPriceMinor ?? v.priceMinor);
      return {
        viewedAt: row.viewedAt,
        product: {
          id: row.product.id,
          slug: row.product.slug,
          name: row.product.name,
          subtitle: row.product.subtitle,
          fixture: row.product.fixture,
          category: row.product.category,
          image: row.product.images[0] ?? null,
          minPriceMinor: prices.length ? Math.min(...prices) : null,
          currency: row.product.variants[0]?.currency ?? "INR",
        },
      };
    }),
  });
});

catalogueCustomer.post("/me/recently-viewed", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const { productId } = z.object({ productId: uuidSchema }).strict().parse(request.body);
  found(
    await db.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, select: { id: true } }),
    "Product not found.",
  );
  await db.recentlyViewed.upsert({
    where: { userId_productId: { userId: session.actorId, productId } },
    update: { viewedAt: new Date() },
    create: { userId: session.actorId, productId },
  });
  response.status(204).end();
});

// --- Private customer photo uploads (server-validated with sharp) ---
const uploadSchema = z
  .object({
    filename: z.string().trim().min(1).max(160),
    dataBase64: z.string().min(16).max(Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 64),
    purpose: z.enum(["customisation", "booking_reference", "ai_input", "review_attachment"]).default("customisation"),
  })
  .strict();

catalogueCustomer.post("/uploads", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  response.set("Cache-Control", "no-store");

  const body = uploadSchema.parse(request.body);
  const cleanedBase64 = body.dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
  const buffer = Buffer.from(cleanedBase64, "base64");

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new ApiError(422, "INVALID_UPLOAD_SIZE", "Image must be smaller than 8 MB.");
  }

  let metadata: sharp.Metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: MAX_UPLOAD_DIMENSION * MAX_UPLOAD_DIMENSION }).metadata();
  } catch {
    throw new ApiError(422, "INVALID_IMAGE", "The uploaded file is not a valid image.");
  }

  const formatInfo = metadata.format ? ALLOWED_FORMATS[metadata.format] : undefined;
  if (!formatInfo) {
    throw new ApiError(422, "UNSUPPORTED_FORMAT", "Only JPEG, PNG and WebP images are supported.");
  }
  const widthPx = metadata.width ?? 0;
  const heightPx = metadata.height ?? 0;
  if (widthPx < MIN_UPLOAD_DIMENSION || heightPx < MIN_UPLOAD_DIMENSION) {
    throw new ApiError(
      422,
      "IMAGE_TOO_SMALL",
      `Image must be at least ${MIN_UPLOAD_DIMENSION}×${MIN_UPLOAD_DIMENSION} pixels.`,
    );
  }
  if (widthPx > MAX_UPLOAD_DIMENSION || heightPx > MAX_UPLOAD_DIMENSION) {
    throw new ApiError(
      422,
      "IMAGE_TOO_LARGE",
      `Image dimensions must not exceed ${MAX_UPLOAD_DIMENSION} pixels per side.`,
    );
  }

  // Re-encode to strip unsafe metadata/EXIF while preserving full resolution.
  let cleanBuffer: Buffer;
  try {
    const pipeline = sharp(buffer).rotate();
    cleanBuffer =
      metadata.format === "png"
        ? await pipeline.png().toBuffer()
        : metadata.format === "webp"
          ? await pipeline.webp({ quality: 92 }).toBuffer()
          : await pipeline.jpeg({ quality: 92 }).toBuffer();
  } catch {
    throw new ApiError(422, "IMAGE_PROCESSING_FAILED", "Could not safely process this image.");
  }

  const finalMeta = await sharp(cleanBuffer).metadata();
  const sha256 = createHash("sha256").update(cleanBuffer).digest("hex");
  const storageKey = `${randomUUID()}.${formatInfo.ext}`;
  const targetPath = safeFilePath(storageKey);

  await mkdir(privateUploadRoot(), { recursive: true });
  await writeFile(targetPath, cleanBuffer, { flag: "wx" });

  const safeFilename = body.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120);
  const upload = await db.customerUpload.create({
    data: {
      userId: session.actorId,
      storageKey,
      originalFilename: safeFilename,
      mimeType: formatInfo.mime,
      sizeBytes: cleanBuffer.length,
      widthPx: finalMeta.width ?? widthPx,
      heightPx: finalMeta.height ?? heightPx,
      sha256,
      purpose: body.purpose,
      validationStatus: "READY",
      validationMessage: "Validated image stored privately. Print readiness depends on the selected product size.",
    },
    select: {
      id: true,
      originalFilename: true,
      mimeType: true,
      sizeBytes: true,
      widthPx: true,
      heightPx: true,
      validationStatus: true,
      validationMessage: true,
      createdAt: true,
    },
  });

  response.status(201).json({
    ...upload,
    previewUrl: `/api/v1/uploads/${upload.id}/file`,
  });
});

catalogueCustomer.get("/uploads/:id/file", async (request, response) => {
  const session = await requireAuth(request);
  const uploadId = uuidSchema.parse(request.params.id);
  const isStaff = session.permissions.includes("catalog.manage");
  const upload = found(
    await db.customerUpload.findFirst({
      where: isStaff ? { id: uploadId } : { id: uploadId, userId: session.actorId },
      select: { storageKey: true, mimeType: true, originalFilename: true },
    }),
    "Upload not found.",
  );

  const bytes = await readFile(safeFilePath(upload.storageKey));
  response
    .set("Cache-Control", "private, no-store")
    .set("X-Content-Type-Options", "nosniff")
    .set("Content-Type", upload.mimeType)
    .set("Content-Disposition", `inline; filename="${upload.originalFilename.replace(/"/g, "")}"`)
    .send(bytes);
});

// --- Saved customisations ---
const cropSchema = z
  .object({
    x: z.number().min(-100).max(100),
    y: z.number().min(-100).max(100),
    zoom: z.number().min(1).max(3),
    edits: z.object({
      width: z.number().int().min(64).max(4096),
      height: z.number().int().min(64).max(4096),
      brightness: z.number().min(50).max(150),
      contrast: z.number().min(50).max(150),
      colour: z.number().min(0).max(200),
      warmth: z.number().min(-50).max(50),
      sharpness: z.number().min(0).max(100),
      upscale: z.boolean(),
    }).strict().optional(),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
  })
  .strict();

const customisationSchema = z
  .object({
    productId: uuidSchema,
    variantId: uuidSchema,
    uploadId: uuidSchema.nullable().optional(),
    customText: z.string().trim().max(120).default(""),
    fontFamily: z.enum(["Playfair Display", "Inter", "Georgia"]).default("Playfair Display"),
    textColour: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#171717"),
    crop: cropSchema.default({ x: 0, y: 0, zoom: 1, rotation: 0 }),
  })
  .strict();

catalogueCustomer.get("/customisations", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const productIdParam = typeof request.query.productId === "string" ? uuidSchema.parse(request.query.productId) : undefined;
  const items = await db.savedCustomisation.findMany({
    where: {
      userId: session.actorId,
      status: "SAVED",
      ...(productIdParam ? { productId: productIdParam } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: {
      id: true,
      productId: true,
      variantId: true,
      uploadId: true,
      customText: true,
      fontFamily: true,
      textColour: true,
      cropJson: true,
      printCheckStatus: true,
      printCheckNotes: true,
      printCheckDetails: true,
      createdAt: true,
      product: { select: { slug: true, name: true } },
      variant: { select: { label: true, sku: true, printWidthPx: true, printHeightPx: true } },
      upload: { select: { id: true, originalFilename: true, widthPx: true, heightPx: true } },
    },
  });
  response.json({ items });
});

catalogueCustomer.post("/customisations", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  response.set("Cache-Control", "no-store");

  const data = customisationSchema.parse(request.body);
  const product = found(
    await db.product.findFirst({
      where: { id: data.productId, status: "PUBLISHED", customisable: true },
      select: { id: true, customConfig: true },
    }),
    "Customisable product not found.",
  );
  const variant = found(
    await db.productVariant.findFirst({
      where: { id: data.variantId, productId: product.id, status: "PUBLISHED" },
      select: { id: true, printWidthPx: true, printHeightPx: true },
    }),
    "Selected variant not found for this product.",
  );

  let upload: { id: string; widthPx: number; heightPx: number } | null = null;
  if (data.uploadId) {
    upload = found(
      await db.customerUpload.findFirst({
        where: { id: data.uploadId, userId: session.actorId, validationStatus: "READY" },
        select: { id: true, widthPx: true, heightPx: true },
      }),
      "Uploaded image not found.",
    );
  }

  const config =
    product.customConfig && typeof product.customConfig === "object"
      ? (product.customConfig as { requiresPhoto?: boolean })
      : {};
  // Limit print quality to native pixels retained after rotation and crop, even for AI enlargements.
  const { edits, rotation, zoom } = data.crop;
  const sourceW = upload && (rotation % 180 ? upload.heightPx : upload.widthPx);
  const sourceH = upload && (rotation % 180 ? upload.widthPx : upload.heightPx);
  const scale = edits && sourceW && sourceH
    ? Math.min(1, sourceW / edits.width / zoom, sourceH / edits.height / zoom) : 1;
  const check = evaluatePrintQuality({
    requiredWidthPx: variant.printWidthPx,
    requiredHeightPx: variant.printHeightPx,
    uploadWidthPx: edits && upload ? Math.floor(edits.width * scale * zoom) : sourceW,
    uploadHeightPx: edits && upload ? Math.floor(edits.height * scale * zoom) : sourceH,
    zoom: data.crop.zoom,
    requiresPhoto: Boolean(config.requiresPhoto) || !data.customText,
  });

  const saved = await db.savedCustomisation.create({
    data: {
      userId: session.actorId,
      productId: product.id,
      variantId: variant.id,
      uploadId: upload?.id ?? null,
      customText: data.customText,
      fontFamily: data.fontFamily,
      textColour: data.textColour,
      cropJson: data.crop,
      printCheckStatus: check.status,
      printCheckNotes: check.notes,
      printCheckDetails: check.details,
    },
    select: {
      id: true,
      productId: true,
      variantId: true,
      uploadId: true,
      customText: true,
      fontFamily: true,
      textColour: true,
      cropJson: true,
      printCheckStatus: true,
      printCheckNotes: true,
      printCheckDetails: true,
      createdAt: true,
      variant: { select: { label: true, sku: true, printWidthPx: true, printHeightPx: true } },
      upload: { select: { id: true, originalFilename: true, widthPx: true, heightPx: true } },
    },
  });

  response.status(201).json(saved);
});

catalogueCustomer.get("/customisations/:id", async (request, response) => {
  const session = await requireAuth(request);
  response.set("Cache-Control", "no-store");
  const item = found(
    await db.savedCustomisation.findFirst({
      where: { id: uuidSchema.parse(request.params.id), userId: session.actorId },
    }),
    "Saved customisation not found.",
  );
  response.json(item);
});

catalogueCustomer.delete("/customisations/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const id = uuidSchema.parse(request.params.id);
  const existing = found(
    await db.savedCustomisation.findFirst({
      where: { id, userId: session.actorId },
      select: { id: true, upload: { select: { id: true, storageKey: true } } },
    }),
    "Saved customisation not found.",
  );
  await db.savedCustomisation.update({ where: { id: existing.id }, data: { status: "ARCHIVED" } });
  // Optional: unlink orphaned files only when retention policy allows. Keep helper ready.
  void unlink;
  response.status(204).end();
});
