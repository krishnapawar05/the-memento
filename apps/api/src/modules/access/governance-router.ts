import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { recordActivity } from "../audit/activity.js";
import { clientIp, emailSchema, hashPassword, passwordSchema } from "../auth/security.js";
import { ROLE_CODES, ensureSystemRoles } from "../auth/roles.js";
import { requireCsrf, requirePermission } from "./staff-session.js";

export const adminOverviewRouter = Router();
export const superAdminRouter = Router();

for (const router of [adminOverviewRouter, superAdminRouter]) {
  router.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
}

adminOverviewRouter.get("/overview", async (request, response) => {
  const actor = await requirePermission(request, "photography.manage");
  const [services, publishedServices, albums] = await Promise.all([
    db.photographyService.count(),
    db.photographyService.count({ where: { status: "PUBLISHED" } }),
    db.galleryAlbum.count(),
  ]);
  response.json({
    actor: { id: actor.actorId, displayName: actor.actorName, roles: actor.roles, permissions: actor.permissions },
    counts: { services, publishedServices, albums },
  });
});

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// Append-only audit logs cannot be modified or deleted via API.
for (const path of ["/activity", "/activity/:id", "/security-events", "/security-events/:id"]) {
  superAdminRouter.all(path, (request, response, next) => {
    if (request.method === "GET") {
      next();
      return;
    }
    response.status(405).json({
      error: { code: "METHOD_NOT_ALLOWED", message: "Audit logs are append-only and cannot be modified or deleted." },
    });
  });
}

superAdminRouter.get("/activity", async (request, response) => {
  await requirePermission(request, "audit.activity.read");
  const { page, limit } = listQuery.parse(request.query);
  const items = await db.adminActivityLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
  });
  response.json({ items: items.slice(0, limit), nextPage: items.length > limit ? page + 1 : null });
});

superAdminRouter.get("/security-events", async (request, response) => {
  await requirePermission(request, "audit.security.read");
  const { page, limit } = listQuery.parse(request.query);
  const items = await db.auditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * limit,
    take: limit + 1,
  });
  response.json({ items: items.slice(0, limit), nextPage: items.length > limit ? page + 1 : null });
});

superAdminRouter.get("/restricted-settings", async (request, response) => {
  await requirePermission(request, "settings.restricted");
  response.json({
    settings: {
      staffSessionMaxHours: 12,
      customerSessionMaxDays: 7,
      auditRetentionPolicy: "Append-only — pending B2World retention approval (D15)",
      mfaPolicy: "Pending B2World approval (D03)",
    },
  });
});

superAdminRouter.get("/admins", async (request, response) => {
  await requirePermission(request, "access.admin.manage");
  const users = await db.user.findMany({
    where: { roles: { some: { role: { code: { in: [ROLE_CODES.ADMIN, ROLE_CODES.SUPER_ADMIN] } } } } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      email: true,
      displayName: true,
      active: true,
      emailVerifiedAt: true,
      createdAt: true,
      roles: { select: { role: { select: { code: true } } } },
    },
  });
  response.json({
    items: users.map((user) => ({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      active: user.active,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      roles: user.roles.map(({ role }) => role.code),
    })),
  });
});

const createAdminSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: passwordSchema,
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

superAdminRouter.post("/admins", async (request, response) => {
  const actor = await requirePermission(request, "access.admin.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const data = createAdminSchema.parse(request.body);
  const passwordHash = await hashPassword(data.password);

  const created = await db.$transaction(async (tx) => {
    const { admin } = await ensureSystemRoles(tx);
    const user = await tx.user.create({
      data: {
        email: data.email,
        displayName: data.displayName,
        passwordHash,
        emailVerifiedAt: new Date(),
        roles: { create: { roleId: admin.id } },
      },
      select: { id: true, email: true, displayName: true, active: true, createdAt: true },
    });
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "create",
        module: "admin-accounts",
        entityId: user.id,
        approvalStatus: "approved",
        reason: data.reason,
        requestId: randomUUID(),
      },
      null,
      { ...user, roles: [ROLE_CODES.ADMIN] },
    );
    return user;
  });

  response.status(201).json({ ...created, roles: [ROLE_CODES.ADMIN] });
});

const updateAdminSchema = z
  .object({
    active: z.boolean(),
    reason: z.string().trim().min(3).max(300),
  })
  .strict();

superAdminRouter.patch("/admins/:id", async (request, response) => {
  const actor = await requirePermission(request, "access.admin.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const targetId = z.string().uuid().parse(request.params.id);
  const data = updateAdminSchema.parse(request.body);

  const updated = await db.$transaction(async (tx) => {
    const target = found(
      await tx.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          email: true,
          displayName: true,
          active: true,
          roles: { select: { role: { select: { code: true } } } },
        },
      }),
      "Admin account not found.",
    );
    const roles = target.roles.map(({ role }) => role.code);
    if (roles.includes(ROLE_CODES.SUPER_ADMIN)) {
      throw new ApiError(403, "SUPER_ADMIN_PROTECTED", "Super Admin accounts cannot be altered from this endpoint.");
    }
    if (!roles.includes(ROLE_CODES.ADMIN)) {
      throw new ApiError(404, "NOT_FOUND", "Admin account not found.");
    }
    const next = await tx.user.update({
      where: { id: targetId },
      data: { active: data.active },
      select: { id: true, email: true, displayName: true, active: true },
    });
    if (!data.active) {
      await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    await recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "update",
        module: "admin-accounts",
        entityId: targetId,
        approvalStatus: "approved",
        reason: data.reason,
        requestId: randomUUID(),
      },
      { id: target.id, email: target.email, displayName: target.displayName, active: target.active },
      next,
    );
    return { ...next, roles };
  });

  response.json(updated);
});
