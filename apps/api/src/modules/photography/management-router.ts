import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router, type Response } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { slug } from "./public-router.js";

type Tx = Prisma.TransactionClient;
type Versioned = { id: string; updatedAt: Date };
type Collection<T, A> = {
  findMany(options: { take: number; skip: number; orderBy: { id: "asc" } }): Promise<Versioned[]>;
  findUnique(options: { where: { id: string } }): Promise<Versioned | null>;
  create(options: { data: T }): Promise<Versioned>;
  update(options: { where: { id: string }; data: T | A }): Promise<Versioned>;
};

const id = z.string().uuid();
const label = z.string().trim().min(1).max(120);
const short = z.string().trim().min(1).max(500);
const prose = z.string().trim().min(1).max(8000);
const position = z.number().int().min(0).max(10000);
const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
const ordered = { position, status };
const money = {
  amountMinor: z.number().int().min(0).max(1000000000).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
};
function validAmount(input: { amountMinor: number | null; currency: string | null }) {
  return (input.amountMinor === null) === (input.currency === null);
}

const photo = "photography.manage";
const galleries = "gallery.manage";
const portfolio = "portfolio.manage";
const content = "content.edit";
const serviceSchema = z.object({
  ...ordered, slug, title: label, summary: short, introduction: prose, coverId: id,
}).strict();
const packageSchema = z.object({
  ...ordered, ...money, serviceId: id, slug, title: label, description: short,
  durationMinutes: z.number().int().min(1).max(10080).nullable(),
  features: z.array(short).min(1).max(20),
}).strict().refine(validAmount);
const addOnSchema = z.object({
  ...ordered, ...money, serviceId: id, slug, title: label, description: short,
}).strict().refine(validAmount);
const projectSchema = z.object({
  ...ordered, slug, title: label, summary: short, story: prose, serviceId: id, coverId: id, albumId: id.nullable(),
}).strict();
const albumSchema = z.object({
  ...ordered, slug, title: label, description: short, serviceId: id, visibility: z.enum(["PUBLIC", "PRIVATE"]), categorySlug: z.enum(["events", "product-photography"]).nullable().default(null),
}).strict();
const imageSchema = z.object({
  ...ordered, albumId: id, assetId: id, caption: short,
}).strict();
const videoSchema = z.object({
  ...ordered, albumId: id, title: label, rightsCleared: z.boolean(),
  source: z.string().max(180).regex(/^\/media\/public\/[a-z0-9-]+\.(mp4|webm)$/),
  captions: z.string().max(180).regex(/^\/media\/public\/[a-z0-9-]+\.vtt$/),
}).strict();
const mediaSchema = z.object({
  stem: slug, alt: short,
  width: z.number().int().min(1).max(6000), height: z.number().int().min(1).max(6000),
  variantWidths: z.array(z.number().int().min(1).max(6000)).min(1).max(8),
  rightsCleared: z.boolean(),
}).strict().refine((value) => value.variantWidths.every((width, index) =>
  width <= value.width && (index === 0 || width > (value.variantWidths[index - 1] ?? 0))));
const aboutSchema = z.object({
  key: z.literal("about"), heading: label, story: prose, studio: prose, status,
  team: z.array(z.object({ name: label, role: label, bio: short }).strict()).max(30),
}).strict();

function version(row: Versioned) {
  return '"' + row.updatedAt.toISOString() + '"';
}

export const photographyManagement = Router();
photographyManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

function register<T, A extends { status: "ARCHIVED" } | { rightsCleared: false }>(resource: string, permission: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  collection: (transaction: Tx) => Collection<T, A>, archive: A) {
  const path = "/" + resource;
  photographyManagement.get(path, async (request, response) => {
    await requirePermission(request, permission);
    const page = z.coerce.number().int().min(1).max(1000).default(1).parse(request.query.page);
    const items = await collection(db).findMany({ orderBy: { id: "asc" }, take: 26, skip: (page - 1) * 25 });
    response.json({ items: items.slice(0, 25), nextPage: items.length === 26 ? page + 1 : null });
  });
  photographyManagement.get(path + "/:id", async (request, response) => {
    await requirePermission(request, permission);
    const row = found(await collection(db).findUnique({ where: { id: id.parse(request.params.id) } }), "Record not found.");
    response.set("ETag", version(row)).json(row);
  });

  function send(response: Response, row: Versioned, code: number) {
    response.status(code).set("ETag", version(row)).json(row);
  }

  const reasonSchema = z.string().trim().min(3).max(300);
  photographyManagement.post(path, async (request, response) => {
    const actor = await requirePermission(request, permission);
    requireCsrf(request, actor, true);
    const reason = reasonSchema.parse(request.get("X-Change-Reason"));
    const data = schema.parse(request.body);
    const next = await db.$transaction(async (tx) => {
      const row = await collection(tx).create({ data });
      await recordActivity(tx, {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        module: resource, entityId: row.id, action: "create",
        approvalStatus: null, requestId: randomUUID(), reason,
      }, null, row);
      return row;
    });
    send(response, next, 201);
  });

  photographyManagement.route(path + "/:id").put(mutate("update")).delete(mutate("archive"));
  function mutate(action: "update" | "archive") {
    return async (request: import("express").Request, response: Response) => {
      const actor = await requirePermission(request, permission);
      requireCsrf(request, actor, true);
      const key = id.parse(request.params.id);
      const reason = reasonSchema.parse(request.get("X-Change-Reason"));
      const match = request.get("If-Match");
      if (!match) throw new ApiError(428, "VERSION_REQUIRED", "Supply the current record ETag in If-Match.");
      const data = action === "update" ? schema.parse(request.body) : archive;
      const next = await db.$transaction(async (tx) => {
        const store = collection(tx);
        const before = found(await store.findUnique({ where: { id: key } }), "Record not found.");
        if (version(before) !== match) throw new ApiError(412, "STALE_VERSION", "Refresh the record before changing it.");
        const row = await store.update({ where: { id: key }, data });
        await recordActivity(tx, {
          actorId: actor.actorId,
          actorName: actor.actorName,
          sessionId: actor.sessionId,
          ipAddress: clientIp(request),
          module: resource, entityId: key, action,
          approvalStatus: null, requestId: randomUUID(), reason,
        }, before, row);
        return row;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      send(response, next, 200);
    };
  }
}

register("services", photo, serviceSchema, (tx) => tx.photographyService, { status: "ARCHIVED" });
register("service-packages", photo, packageSchema, (tx) => tx.servicePackage, { status: "ARCHIVED" });
register("service-add-ons", photo, addOnSchema, (tx) => tx.serviceAddOn, { status: "ARCHIVED" });
register("portfolio", portfolio, projectSchema, (tx) => tx.portfolioProject, { status: "ARCHIVED" });
register("gallery-albums", galleries, albumSchema, (tx) => tx.galleryAlbum, { status: "ARCHIVED" });
register("gallery-images", galleries, imageSchema, (tx) => tx.galleryImage, { status: "ARCHIVED" });
register("gallery-videos", galleries, videoSchema, (tx) => tx.galleryVideo, { status: "ARCHIVED" });
register("media-assets", galleries, mediaSchema, (tx) => tx.mediaAsset, { rightsCleared: false });
register("about", content, aboutSchema, (tx) => tx.aboutContent, { status: "ARCHIVED" });
