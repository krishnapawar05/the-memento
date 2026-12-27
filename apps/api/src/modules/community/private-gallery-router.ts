import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireAuth, requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp, digestToken, generateToken } from "../auth/security.js";

export const privateGalleryRouter = Router();
export const privateGalleryManagement = Router();

for (const r of [privateGalleryRouter, privateGalleryManagement]) {
  r.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
}

const uuidSchema = z.string().uuid();
const webImagesDir = fileURLToPath(new URL("../../../../web/public/images", import.meta.url));

async function checkAlbumAccess(albumId: string, userId: string) {
  const album = await db.galleryAlbum.findUnique({
    where: { id: albumId },
    include: {
      grants: { where: { userId, revokedAt: null }, take: 1 },
      service: { select: { slug: true, title: true } },
    },
  });
  if (!album) return null;
  const isOwner = album.ownerId === userId;
  const grant = album.grants[0];
  if (!isOwner && !grant) return null;
  return {
    album,
    isOwner,
    canDownload: isOwner ? album.allowDownloads : Boolean(grant?.canDownload && album.allowDownloads),
  };
}

// Customer's private gallery index (albums + uploads + saved designs).
privateGalleryRouter.get("/me/galleries", async (request, response) => {
  const session = await requireAuth(request);
  const [albums, uploads, designs] = await Promise.all([
    db.galleryAlbum.findMany({
      where: {
        OR: [
          { ownerId: session.actorId },
          { grants: { some: { userId: session.actorId, revokedAt: null } } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      include: {
        service: { select: { slug: true, title: true } },
        grants: { where: { userId: session.actorId, revokedAt: null }, select: { canDownload: true } },
        _count: { select: { images: true } },
      },
    }),
    db.customerUpload.findMany({
      where: { userId: session.actorId, validationStatus: "READY" },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, originalFilename: true, purpose: true, widthPx: true, heightPx: true, createdAt: true },
    }),
    db.generatedDesign.findMany({
      where: { userId: session.actorId, status: "SAVED" },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { id: true, title: true, productType: true, widthPx: true, heightPx: true, printCheckStatus: true, createdAt: true },
    }),
  ]);

  response.json({
    albums: albums.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      description: a.description,
      visibility: a.visibility,
      service: a.service,
      imageCount: a._count.images,
      isOwner: a.ownerId === session.actorId,
      canDownload: a.ownerId === session.actorId ? a.allowDownloads : Boolean(a.grants[0]?.canDownload && a.allowDownloads),
    })),
    uploads: uploads.map((u) => ({ ...u, previewUrl: `/api/v1/uploads/${u.id}/file` })),
    designs: designs.map((d) => ({ ...d, previewUrl: `/api/v1/studio/designs/${d.id}/file` })),
  });
});

privateGalleryRouter.get("/me/galleries/:albumId", async (request, response) => {
  const session = await requireAuth(request);
  const albumId = uuidSchema.parse(request.params.albumId);
  const access = found(await checkAlbumAccess(albumId, session.actorId), "Gallery not found.");

  const [images, favs, shares] = await Promise.all([
    db.galleryImage.findMany({
      where: { albumId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      include: { asset: { select: { stem: true, alt: true, width: true, height: true, variantWidths: true } } },
    }),
    db.galleryFavourite.findMany({ where: { userId: session.actorId, albumId }, select: { imageId: true } }),
    access.isOwner
      ? db.galleryShareLink.findMany({
          where: { albumId, revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
          select: { id: true, allowDownloads: true, expiresAt: true, createdAt: true },
        })
      : [],
  ]);

  const favSet = new Set(favs.map((f) => f.imageId));
  response.json({
    album: {
      id: access.album.id,
      title: access.album.title,
      description: access.album.description,
      service: access.album.service,
      isOwner: access.isOwner,
      canDownload: access.canDownload,
    },
    images: images.map((img) => ({
      id: img.id,
      caption: img.caption,
      asset: img.asset,
      favourited: favSet.has(img.id),
      downloadUrl: access.canDownload ? `/api/v1/me/galleries/${albumId}/images/${img.id}/download` : null,
    })),
    shares,
  });
});

privateGalleryRouter.put("/me/gallery-favourites/:imageId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const imageId = uuidSchema.parse(request.params.imageId);
  const img = found(await db.galleryImage.findUnique({ where: { id: imageId }, select: { id: true, albumId: true } }), "Image not found.");
  found(await checkAlbumAccess(img.albumId, session.actorId), "Gallery not found.");

  await db.galleryFavourite.upsert({
    where: { userId_imageId: { userId: session.actorId, imageId } },
    update: {},
    create: { userId: session.actorId, albumId: img.albumId, imageId },
  });
  response.json({ favourited: true });
});

privateGalleryRouter.delete("/me/gallery-favourites/:imageId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const imageId = uuidSchema.parse(request.params.imageId);
  await db.galleryFavourite.deleteMany({ where: { userId: session.actorId, imageId } });
  response.status(204).end();
});

privateGalleryRouter.get("/me/galleries/:albumId/images/:imageId/download", async (request, response) => {
  const session = await requireAuth(request);
  const albumId = uuidSchema.parse(request.params.albumId);
  const imageId = uuidSchema.parse(request.params.imageId);
  const access = found(await checkAlbumAccess(albumId, session.actorId), "Gallery not found.");
  if (!access.canDownload) {
    throw new ApiError(403, "DOWNLOAD_DISABLED", "Downloads are not enabled for this gallery.");
  }
  const img = found(
    await db.galleryImage.findFirst({ where: { id: imageId, albumId }, include: { asset: true } }),
    "Image not found.",
  );
  const bestWidth = img.asset.variantWidths.at(-1) ?? 768;
  const filename = path.basename(`${img.asset.stem}-${bestWidth}.webp`);
  const bytes = await readFile(path.join(webImagesDir, filename));
  response
    .set("Cache-Control", "private, no-store")
    .set("X-Content-Type-Options", "nosniff")
    .set("Content-Type", "image/webp")
    .set("Content-Disposition", `attachment; filename="${filename}"`)
    .send(bytes);
});

privateGalleryRouter.post("/me/galleries/:albumId/shares", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const albumId = uuidSchema.parse(request.params.albumId);
  const access = found(await checkAlbumAccess(albumId, session.actorId), "Gallery not found.");
  if (!access.isOwner) throw new ApiError(403, "FORBIDDEN", "Only the gallery owner can create share links.");

  const data = z
    .object({
      expiresInHours: z.number().int().min(1).max(720).default(72),
      allowDownloads: z.boolean().default(false),
    })
    .strict()
    .parse(request.body);

  const token = generateToken();
  const expiresAt = new Date(Date.now() + data.expiresInHours * 3600_000);
  const created = await db.galleryShareLink.create({
    data: {
      albumId,
      tokenDigest: digestToken(token),
      allowDownloads: data.allowDownloads && access.album.allowDownloads,
      expiresAt,
      createdById: session.actorId,
    },
    select: { id: true, allowDownloads: true, expiresAt: true, createdAt: true },
  });

  // Return plain token ONCE; only digest is stored in PostgreSQL.
  response.status(201).json({ ...created, token, sharePath: `/gallery/share/${token}` });
});

privateGalleryRouter.delete("/me/galleries/:albumId/shares/:shareId", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const albumId = uuidSchema.parse(request.params.albumId);
  const shareId = uuidSchema.parse(request.params.shareId);
  const access = found(await checkAlbumAccess(albumId, session.actorId), "Gallery not found.");
  if (!access.isOwner) throw new ApiError(403, "FORBIDDEN", "Only the gallery owner can revoke share links.");

  await db.galleryShareLink.updateMany({ where: { id: shareId, albumId }, data: { revokedAt: new Date() } });
  response.status(204).end();
});

// Public redemption of an unrevoked, non-expired share token.
privateGalleryRouter.get("/gallery-shares/:token", async (request, response) => {
  const token = z.string().regex(/^[A-Za-z0-9_-]{32,128}$/).parse(request.params.token);
  const share = await db.galleryShareLink.findUnique({
    where: { tokenDigest: digestToken(token) },
    include: {
      album: {
        include: {
          images: {
            orderBy: [{ position: "asc" }, { id: "asc" }],
            include: { asset: { select: { stem: true, alt: true, width: true, height: true, variantWidths: true } } },
          },
        },
      },
    },
  });
  if (!share || share.revokedAt || share.expiresAt <= new Date()) {
    throw new ApiError(404, "SHARE_EXPIRED", "This share link is invalid, expired or has been revoked.");
  }
  const downloadsAllowed = share.allowDownloads && share.album.allowDownloads;
  response.json({
    albumTitle: share.album.title,
    albumDescription: share.album.description,
    expiresAt: share.expiresAt,
    allowDownloads: downloadsAllowed,
    images: share.album.images.map((img) => ({
      id: img.id,
      caption: img.caption,
      asset: img.asset,
      downloadUrl: downloadsAllowed ? `/api/v1/gallery-shares/${encodeURIComponent(token)}/images/${img.id}/download` : null,
    })),
  });
});

privateGalleryRouter.get("/gallery-shares/:token/images/:imageId/download", async (request, response) => {
  const token = z.string().regex(/^[A-Za-z0-9_-]{32,128}$/).parse(request.params.token);
  const imageId = uuidSchema.parse(request.params.imageId);
  const share = await db.galleryShareLink.findUnique({
    where: { tokenDigest: digestToken(token) },
    include: { album: { select: { id: true, allowDownloads: true } } },
  });
  if (!share || share.revokedAt || share.expiresAt <= new Date()) {
    throw new ApiError(404, "SHARE_EXPIRED", "This share link is invalid, expired or has been revoked.");
  }
  if (!share.allowDownloads || !share.album.allowDownloads) {
    throw new ApiError(403, "DOWNLOAD_DISABLED", "Downloads are not enabled for this share link.");
  }
  const img = found(
    await db.galleryImage.findFirst({ where: { id: imageId, albumId: share.albumId }, include: { asset: true } }),
    "Image not found.",
  );
  const bestWidth = img.asset.variantWidths.at(-1) ?? 768;
  const filename = path.basename(`${img.asset.stem}-${bestWidth}.webp`);
  const bytes = await readFile(path.join(webImagesDir, filename));
  response
    .set("Cache-Control", "private, no-store")
    .set("X-Content-Type-Options", "nosniff")
    .set("Content-Type", "image/webp")
    .set("Content-Disposition", `attachment; filename="${filename}"`)
    .send(bytes);
});

// --- Admin Private Gallery Access Management ---
privateGalleryManagement.get("/galleries/:albumId/access", async (request, response) => {
  await requirePermission(request, "gallery.manage");
  const albumId = uuidSchema.parse(request.params.albumId);
  const album = found(
    await db.galleryAlbum.findUnique({
      where: { id: albumId },
      select: { id: true, title: true, ownerId: true, visibility: true, status: true, allowDownloads: true },
    }),
    "Album not found.",
  );
  const [grants, shares] = await Promise.all([
    db.galleryGrant.findMany({
      where: { albumId },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, displayName: true, email: true } } },
    }),
    db.galleryShareLink.findMany({
      where: { albumId },
      orderBy: { createdAt: "desc" },
      select: { id: true, allowDownloads: true, expiresAt: true, revokedAt: true, createdAt: true },
    }),
  ]);
  response.json({ album, grants, shares });
});

privateGalleryManagement.patch("/galleries/:albumId/settings", async (request, response) => {
  const actor = await requirePermission(request, "gallery.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const albumId = uuidSchema.parse(request.params.albumId);
  const data = z
    .object({
      allowDownloads: z.boolean().optional(),
      visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
      status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
      reason: z.string().trim().min(3).max(300),
    })
    .strict()
    .parse(request.body);
  const { reason, ...patch } = data;

  const updated = await db.$transaction(async (tx) => {
    const before = found(await tx.galleryAlbum.findUnique({ where: { id: albumId } }), "Album not found.");
    const next = await tx.galleryAlbum.update({ where: { id: albumId }, data: patch });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update_gallery_settings",
        module: "gallery-grants",
        entityId: albumId,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      { allowDownloads: before.allowDownloads, visibility: before.visibility, status: before.status },
      { allowDownloads: next.allowDownloads, visibility: next.visibility, status: next.status },
    );
    return next;
  });
  response.json(updated);
});

privateGalleryManagement.delete("/galleries/:albumId/shares/:shareId", async (request, response) => {
  const actor = await requirePermission(request, "gallery.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const albumId = uuidSchema.parse(request.params.albumId);
  const shareId = uuidSchema.parse(request.params.shareId);
  const reason = z.string().trim().min(3).max(300).parse(request.get("X-Change-Reason") ?? "Share link revoked by staff");

  await db.$transaction(async (tx) => {
    const before = found(await tx.galleryShareLink.findFirst({ where: { id: shareId, albumId } }), "Share link not found.");
    const next = await tx.galleryShareLink.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "revoke_share_link",
        module: "gallery-grants",
        entityId: shareId,
        approvalStatus: null,
        reason,
        requestId: randomUUID(),
      },
      { revokedAt: before.revokedAt },
      { revokedAt: next.revokedAt },
    );
  });
  response.status(204).end();
});
privateGalleryManagement.post("/galleries/:albumId/grants", async (request, response) => {
  const actor = await requirePermission(request, "gallery.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const albumId = uuidSchema.parse(request.params.albumId);
  const data = z
    .object({
      userId: uuidSchema,
      canDownload: z.boolean().default(false),
      reason: z.string().trim().min(3).max(300),
    })
    .strict()
    .parse(request.body);

  const grant = await db.$transaction(async (tx) => {
    found(await tx.galleryAlbum.findUnique({ where: { id: albumId } }), "Album not found.");
    const row = await tx.galleryGrant.upsert({
      where: { albumId_userId: { albumId, userId: data.userId } },
      update: { canDownload: data.canDownload, revokedAt: null },
      create: { albumId, userId: data.userId, canDownload: data.canDownload },
    });
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "grant_access", module: "gallery-grants", entityId: row.id, approvalStatus: null, reason: data.reason, requestId: randomUUID() },
      null,
      row,
    );
    return row;
  });

  response.status(201).json(grant);
});

privateGalleryManagement.delete("/galleries/:albumId/grants/:userId", async (request, response) => {
  const actor = await requirePermission(request, "gallery.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const albumId = uuidSchema.parse(request.params.albumId);
  const userId = uuidSchema.parse(request.params.userId);
  const reason = z.string().trim().min(3).max(300).parse(request.get("X-Change-Reason") ?? "Access revoked by staff");

  await db.$transaction(async (tx) => {
    const before = found(await tx.galleryGrant.findUnique({ where: { albumId_userId: { albumId, userId } } }), "Grant not found.");
    const next = await tx.galleryGrant.update({ where: { id: before.id }, data: { revokedAt: new Date() } });
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "revoke_access", module: "gallery-grants", entityId: before.id, approvalStatus: null, reason, requestId: randomUUID() },
      before,
      next,
    );
  });

  response.status(204).end();
});
