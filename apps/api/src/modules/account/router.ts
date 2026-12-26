import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { recordSecurityEvent } from "../audit/activity.js";
import { requireAuth, requireCsrf } from "../access/staff-session.js";
import {
  CUSTOMER_SESSION_MS,
  STAFF_SESSION_MS,
  clientIp,
  clientUserAgent,
  digestToken,
  generateToken,
  hashPassword,
  passwordSchema,
  setAuthCookies,
  verifyPassword,
} from "../auth/security.js";

export const accountRouter = Router();

accountRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const profilePatchSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number.")
      .nullable()
      .optional(),
    marketingOptIn: z.boolean().optional(),
    whatsappOptIn: z.boolean().optional(),
  })
  .strict();

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
  })
  .strict();

const addressSchema = z
  .object({
    label: z.string().trim().min(1).max(60),
    recipientName: z.string().trim().min(2).max(120),
    phone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number."),
    line1: z.string().trim().min(3).max(180),
    line2: z.string().trim().max(180).nullable().optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(3).max(16),
    country: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "Use a two-letter country code.")
      .default("IN"),
    isDefault: z.boolean().default(false),
  })
  .strict();

const addressPatchSchema = addressSchema.partial();

const profileSelect = {
  id: true,
  email: true,
  displayName: true,
  phone: true,
  emailVerifiedAt: true,
  marketingOptIn: true,
  whatsappOptIn: true,
  createdAt: true,
  updatedAt: true,
} as const;

accountRouter.get("/", async (request, response) => {
  const session = await requireAuth(request);
  const user = found(
    await db.user.findUnique({ where: { id: session.actorId }, select: profileSelect }),
    "Account not found.",
  );
  const activeSessions = await db.session.count({
    where: { userId: session.actorId, revokedAt: null, expiresAt: { gt: new Date() } },
  });
  response.json({
    ...user,
    roles: session.roles,
    activeSessions,
  });
});

accountRouter.patch("/", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const data = profilePatchSchema.parse(request.body);
  const updated = await db.user.update({
    where: { id: session.actorId },
    data: {
      ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.marketingOptIn !== undefined ? { marketingOptIn: data.marketingOptIn } : {}),
      ...(data.whatsappOptIn !== undefined ? { whatsappOptIn: data.whatsappOptIn } : {}),
    },
    select: profileSelect,
  });
  response.json({ ...updated, roles: session.roles });
});

accountRouter.post("/password", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const { currentPassword, newPassword } = passwordChangeSchema.parse(request.body);
  const user = found(
    await db.user.findUnique({ where: { id: session.actorId }, select: { id: true, passwordHash: true } }),
    "Account not found.",
  );
  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new ApiError(400, "INVALID_PASSWORD", "Your current password is incorrect.");
  if (currentPassword === newPassword) {
    throw new ApiError(400, "PASSWORD_UNCHANGED", "Choose a different password from your current password.");
  }

  const nextHash = await hashPassword(newPassword);
  const maxAgeMs = session.audience === "customer" ? CUSTOMER_SESSION_MS : STAFF_SESSION_MS;
  const nextToken = generateToken();
  const nextCsrf = generateToken();
  const now = new Date();

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash: nextHash } });
    // Revoke all existing sessions and issue a rotated session.
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });
    const created = await tx.session.create({
      data: {
        userId: user.id,
        tokenDigest: digestToken(nextToken),
        csrfTokenDigest: digestToken(nextCsrf),
        audience: session.audience,
        ipAddress: clientIp(request),
        userAgent: clientUserAgent(request),
        expiresAt: new Date(now.getTime() + maxAgeMs),
      },
      select: { id: true },
    });
    await recordSecurityEvent(tx, {
      actorId: user.id,
      sessionId: created.id,
      eventType: "auth.password.changed",
      outcome: "SUCCEEDED",
      ipAddress: clientIp(request),
      userAgent: clientUserAgent(request),
      requestId: randomUUID(),
    });
  });

  setAuthCookies(response, nextToken, nextCsrf, maxAgeMs);
  response.json({ message: "Password updated.", csrfToken: nextCsrf });
});

accountRouter.get("/addresses", async (request, response) => {
  const session = await requireAuth(request);
  const items = await db.customerAddress.findMany({
    where: { userId: session.actorId },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  response.json({ items });
});

accountRouter.post("/addresses", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const data = addressSchema.parse(request.body);

  const created = await db.$transaction(async (tx) => {
    const count = await tx.customerAddress.count({ where: { userId: session.actorId } });
    if (count >= 20) throw new ApiError(422, "ADDRESS_LIMIT", "You can save up to 20 addresses.");
    const shouldBeDefault = data.isDefault || count === 0;
    if (shouldBeDefault) {
      await tx.customerAddress.updateMany({
        where: { userId: session.actorId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.customerAddress.create({
      data: {
        userId: session.actorId,
        label: data.label,
        recipientName: data.recipientName,
        phone: data.phone,
        line1: data.line1,
        line2: data.line2 ?? null,
        city: data.city,
        state: data.state,
        postalCode: data.postalCode,
        country: data.country,
        isDefault: shouldBeDefault,
      },
    });
  });

  response.status(201).json(created);
});

accountRouter.patch("/addresses/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const addressId = uuidSchema.parse(request.params.id);
  const data = addressPatchSchema.parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const existing = found(
      await tx.customerAddress.findFirst({ where: { id: addressId, userId: session.actorId } }),
      "Address not found.",
    );
    if (data.isDefault === true) {
      await tx.customerAddress.updateMany({
        where: { userId: session.actorId, isDefault: true, id: { not: addressId } },
        data: { isDefault: false },
      });
    }
    return tx.customerAddress.update({
      where: { id: existing.id },
      data: {
        ...(data.label !== undefined ? { label: data.label } : {}),
        ...(data.recipientName !== undefined ? { recipientName: data.recipientName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.line1 !== undefined ? { line1: data.line1 } : {}),
        ...(data.line2 !== undefined ? { line2: data.line2 } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.postalCode !== undefined ? { postalCode: data.postalCode } : {}),
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
      },
    });
  });

  response.json(updated);
});

accountRouter.delete("/addresses/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const addressId = uuidSchema.parse(request.params.id);

  await db.$transaction(async (tx) => {
    const existing = found(
      await tx.customerAddress.findFirst({ where: { id: addressId, userId: session.actorId } }),
      "Address not found.",
    );
    await tx.customerAddress.delete({ where: { id: existing.id } });
    if (existing.isDefault) {
      const replacement = await tx.customerAddress.findFirst({
        where: { userId: session.actorId },
        orderBy: { updatedAt: "desc" },
      });
      if (replacement) {
        await tx.customerAddress.update({ where: { id: replacement.id }, data: { isDefault: true } });
      }
    }
  });

  response.status(204).end();
});
