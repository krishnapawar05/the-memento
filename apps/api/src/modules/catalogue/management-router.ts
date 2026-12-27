import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router, type Response } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireCsrf, requirePermission } from "../access/staff-session.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp } from "../auth/security.js";
import { slug } from "../photography/public-router.js";

const id = z.string().uuid();
const label = z.string().trim().min(1).max(120);
const short = z.string().trim().min(1).max(500);
const prose = z.string().trim().min(1).max(8000);
const position = z.number().int().min(0).max(10000);
const status = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
const reasonSchema = z.string().trim().min(3).max(300);

const categorySchema = z
  .object({
    slug,
    name: label,
    description: short,
    position,
    status,
    parentId: id.nullable().default(null),
    coverId: id.nullable().default(null),
  })
  .strict();

const productSchema = z
  .object({
    slug,
    name: label,
    subtitle: short,
    description: prose,
    categoryId: id,
    position,
    status,
    featured: z.boolean().default(false),
    trending: z.boolean().default(false),
    newArrival: z.boolean().default(false),
    bestSeller: z.boolean().default(false),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    seoTitle: z.string().trim().max(120).nullable().default(null),
    seoDescription: z.string().trim().max(240).nullable().default(null),
    customisable: z.boolean().default(false),
  })
  .strict();

const variantSchema = z
  .object({
    productId: id,
    sku: z.string().trim().min(2).max(60),
    label,
    size: z.string().trim().min(1).max(40),
    colour: z.string().trim().min(1).max(40),
    colourHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    material: z.string().trim().min(1).max(60),
    priceMinor: z.number().int().min(0).max(100_000_000),
    discountedPriceMinor: z.number().int().min(0).max(100_000_000).nullable().default(null),
    currency: z.string().regex(/^[A-Z]{3}$/).default("INR"),
    printWidthPx: z.number().int().min(1).max(20000).nullable().default(null),
    printHeightPx: z.number().int().min(1).max(20000).nullable().default(null),
    position,
    status,
  })
  .strict()
  .refine((v) => v.discountedPriceMinor === null || v.discountedPriceMinor <= v.priceMinor, {
    message: "Discounted price cannot exceed regular price.",
  })
  .refine((v) => (v.printWidthPx === null) === (v.printHeightPx === null), {
    message: "Supply both print width and height or omit both.",
  });

const inventoryAdjustSchema = z
  .object({
    onHand: z.number().int().min(0).max(1_000_000),
    reorderPoint: z.number().int().min(0).max(100_000),
  })
  .strict();

function etag(row: { updatedAt: Date }) {
  return '"' + row.updatedAt.toISOString() + '"';
}

export const catalogueManagement = Router();
catalogueManagement.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

type Versioned = { id: string; updatedAt: Date };
type Collection<T> = {
  findMany(options: { take: number; skip: number; orderBy: { id: "asc" } }): Promise<Versioned[]>;
  findUnique(options: { where: { id: string } }): Promise<Versioned | null>;
  create(options: { data: T }): Promise<Versioned>;
  update(options: { where: { id: string }; data: T | { status: "ARCHIVED" } }): Promise<Versioned>;
};

function register<T>(
  resource: string,
  permission: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  collection: (tx: Prisma.TransactionClient) => Collection<T>,
) {
  const base = "/" + resource;
  catalogueManagement.get(base, async (request, response) => {
    await requirePermission(request, permission);
    const page = z.coerce.number().int().min(1).max(1000).default(1).parse(request.query.page);
    const items = await collection(db).findMany({ orderBy: { id: "asc" }, take: 26, skip: (page - 1) * 25 });
    response.json({ items: items.slice(0, 25), nextPage: items.length === 26 ? page + 1 : null });
  });

  catalogueManagement.get(base + "/:id", async (request, response) => {
    await requirePermission(request, permission);
    const row = found(await collection(db).findUnique({ where: { id: id.parse(request.params.id) } }), "Record not found.");
    response.set("ETag", etag(row)).json(row);
  });

  function send(response: Response, row: Versioned, code: number) {
    response.status(code).set("ETag", etag(row)).json(row);
  }

  catalogueManagement.post(base, async (request, response) => {
    const actor = await requirePermission(request, permission);
    requireCsrf(request, actor, process.env.NODE_ENV === "production");
    const reason = reasonSchema.parse(request.get("X-Change-Reason"));
    const data = schema.parse(request.body);
    const row = await db.$transaction(async (tx) => {
      const created = await collection(tx).create({ data });
      if (resource === "product-variants") {
        await tx.inventory.upsert({
          where: { variantId: created.id },
          update: {},
          create: { variantId: created.id, onHand: 0, reserved: 0, reorderPoint: 5 },
        });
      }
      await recordActivity(
        tx,
        {
          actorId: actor.actorId,
          actorName: actor.actorName,
          sessionId: actor.sessionId,
          ipAddress: clientIp(request),
          action: "create",
          module: resource,
          entityId: created.id,
          approvalStatus: null,
          reason,
          requestId: randomUUID(),
        },
        null,
        created,
      );
      return created;
    });
    send(response, row, 201);
  });

  catalogueManagement.route(base + "/:id").put(mutate("update")).delete(mutate("archive"));
  function mutate(action: "update" | "archive") {
    return async (request: import("express").Request, response: Response) => {
      const actor = await requirePermission(request, permission);
      requireCsrf(request, actor, process.env.NODE_ENV === "production");
      const key = id.parse(request.params.id);
      const reason = reasonSchema.parse(request.get("X-Change-Reason"));
      const match = request.get("If-Match");
      if (!match) throw new ApiError(428, "VERSION_REQUIRED", "Supply the current record ETag in If-Match.");
      const data = action === "update" ? schema.parse(request.body) : { status: "ARCHIVED" as const };
      const updated = await db.$transaction(
        async (tx) => {
          const store = collection(tx);
          const before = found(await store.findUnique({ where: { id: key } }), "Record not found.");
          if (etag(before) !== match) {
            throw new ApiError(412, "STALE_VERSION", "Refresh the record before changing it.");
          }
          const row = await store.update({ where: { id: key }, data });
          await recordActivity(
            tx,
            {
              actorId: actor.actorId,
              actorName: actor.actorName,
              sessionId: actor.sessionId,
              ipAddress: clientIp(request),
              action,
              module: resource,
              entityId: key,
              approvalStatus: null,
              reason,
              requestId: randomUUID(),
            },
            before,
            row,
          );
          return row;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      send(response, updated, 200);
    };
  }
}

register("product-categories", "catalog.manage", categorySchema, (tx) => tx.productCategory);
register("products", "catalog.manage", productSchema, (tx) => tx.product);
register("product-variants", "catalog.manage", variantSchema, (tx) => tx.productVariant);

catalogueManagement.get("/inventory", async (request, response) => {
  await requirePermission(request, "inventory.adjust");
  const page = z.coerce.number().int().min(1).max(1000).default(1).parse(request.query.page);
  const items = await db.inventory.findMany({
    orderBy: [{ onHand: "asc" }, { id: "asc" }],
    take: 51, skip: (page-1)*50,
    include: { variant: { select: { sku: true, label: true, product: { select: { name: true, slug: true } } } } },
  });
  response.json({ items: items.slice(0,50), nextPage: items.length > 50 ? page+1 : null });
});

catalogueManagement.put("/inventory/:variantId", async (request, response) => {
  const actor = await requirePermission(request, "inventory.adjust");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const variantId = id.parse(request.params.variantId);
  const reason = reasonSchema.parse(request.get("X-Change-Reason"));
  const data = inventoryAdjustSchema.parse(request.body);
  const match = request.get("If-Match");
  if (!match) throw new ApiError(428, "VERSION_REQUIRED", "Supply the current inventory ETag in If-Match.");

  const updated = await db.$transaction(
    async (tx) => {
      const before = found(await tx.inventory.findUnique({ where: { variantId } }), "Inventory record not found.");
      if (etag(before) !== match) {
        throw new ApiError(412, "STALE_VERSION", "Refresh inventory before adjusting stock.");
      }
      if (data.onHand < before.reserved) {
        throw new ApiError(422, "RESERVED_EXCEEDED", "On-hand stock cannot be below currently reserved quantity.");
      }
      const next = await tx.inventory.update({
        where: { variantId },
        data: { onHand: data.onHand, reorderPoint: data.reorderPoint, version: { increment: 1 } },
      });
      await recordActivity(
        tx,
        {
          actorId: actor.actorId,
          actorName: actor.actorName,
          sessionId: actor.sessionId,
          ipAddress: clientIp(request),
          action: "adjust_inventory",
          module: "inventory",
          entityId: next.id,
          approvalStatus: null,
          reason,
          requestId: randomUUID(),
        },
        before,
        next,
      );
      return next;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.set("ETag", etag(updated)).json(updated);
});
