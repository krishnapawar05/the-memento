import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { recordActivity } from "../audit/activity.js";
import { ADMIN_PERMISSIONS, ALL_PERMISSIONS, ROLE_CODES, SUPER_ADMIN_ONLY_PERMISSIONS } from "../auth/roles.js";
import { clientIp } from "../auth/security.js";
import { isCodEnabled, isRazorpayConfigured } from "../commerce/razorpay.js";
import { getLoyaltyConfig } from "../marketing/service.js";
import { getRewardConfig } from "../rewards/ledger.js";
import { ensureStudioConfig } from "../studio/shared.js";
import { isAiProviderConfigured } from "../studio/provider.js";
import { requireCsrf, requirePermission } from "./staff-session.js";

export const superAdminGovernanceRouter = Router();

superAdminGovernanceRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(300);

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildActivityWhere(query: {
  actor?: string;
  module?: string;
  action?: string;
  from?: string;
  to?: string;
}): Prisma.AdminActivityLogWhereInput {
  const where: Prisma.AdminActivityLogWhereInput = {};
  if (query.actor?.trim()) {
    const term = query.actor.trim();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(term);
    where.OR = isUuid
      ? [{ actorId: term }, { actorName: { contains: term, mode: "insensitive" } }]
      : [{ actorName: { contains: term, mode: "insensitive" } }];
  }
  if (query.module?.trim()) where.module = query.module.trim();
  if (query.action?.trim()) where.action = { contains: query.action.trim(), mode: "insensitive" };
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.to ? { lte: new Date(query.to) } : {}),
    };
  }
  return where;
}

const filterQuerySchema = z.object({
  actor: z.string().max(120).optional(),
  module: z.string().max(80).optional(),
  action: z.string().max(80).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// Rich search, date-range, module and action filtering for append-only activity logs.
superAdminGovernanceRouter.get("/activity/search", async (request, response) => {
  await requirePermission(request, "audit.activity.read");
  const query = filterQuerySchema.parse(request.query);
  const where = buildActivityWhere(query);
  const [total, items, modules] = await Promise.all([
    db.adminActivityLog.count({ where }),
    db.adminActivityLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    db.adminActivityLog.findMany({ distinct: ["module"], select: { module: true }, orderBy: { module: "asc" } }),
  ]);
  response.json({ total, page: query.page, limit: query.limit, items, modules: modules.map((m) => m.module) });
});

// CSV export of filtered activity report (also audited!).
superAdminGovernanceRouter.get("/activity/export", async (request, response) => {
  const actor = await requirePermission(request, "audit.activity.read");
  const query = filterQuerySchema.parse(request.query);
  const where = buildActivityWhere(query);
  const rows = await db.adminActivityLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 500,
  });

  await db.$transaction((tx) =>
    recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "export_activity_report",
        module: "audit-exports",
        entityId: "00000000-0000-0000-0000-000000000012",
        approvalStatus: null,
        reason: `Exported ${rows.length} activity log rows`,
        requestId: randomUUID(),
      },
      null,
      { exportedCount: rows.length, filters: { actor: query.actor, module: query.module, action: query.action } },
    ),
  );

  const header = ["Date", "Actor Name", "Actor ID", "Action", "Module", "Entity ID", "Reason", "Approval", "IP", "Previous Value", "New Value"];
  const csvLines = [
    header.map(csvCell).join(","),
    ...rows.map((r) =>
      [r.createdAt.toISOString(), r.actorName, r.actorId, r.action, r.module, r.entityId, r.reason, r.approvalStatus ?? "", r.ipAddress ?? "", r.previousValue, r.newValue]
        .map(csvCell)
        .join(","),
    ),
  ];

  response
    .set("Content-Type", "text/csv; charset=utf-8")
    .set("Content-Disposition", 'attachment; filename="admin-activity-export.csv"')
    .set("X-Content-Type-Options", "nosniff")
    .send(csvLines.join("\n"));
});

// Deterministic rule-based suspicious activity monitoring (no fabricated alerts).
superAdminGovernanceRouter.get("/suspicious-activity", async (request, response) => {
  await requirePermission(request, "audit.security.read");
  const dayAgo = new Date(Date.now() - 86_400_000);
  const hourAgo = new Date(Date.now() - 3_600_000);

  const [failedAuth, actorBurst, sensitiveActions] = await Promise.all([
    db.auditLog.groupBy({
      by: ["ipAddress", "eventType"],
      where: { outcome: "failure", createdAt: { gte: dayAgo } },
      _count: true,
      having: { outcome: { _count: { gte: 3 } } },
    }),
    db.adminActivityLog.groupBy({
      by: ["actorId", "actorName"],
      where: { createdAt: { gte: hourAgo } },
      _count: true,
      having: { actorId: { _count: { gte: 20 } } },
    }),
    db.adminActivityLog.findMany({
      where: {
        createdAt: { gte: dayAgo },
        action: { in: ["manual_coin_debit", "update_reward_config", "update_loyalty_config", "request_refund", "deactivate_customer", "update_role_permissions"] },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, actorName: true, action: true, module: true, reason: true, ipAddress: true, createdAt: true },
    }),
  ]);

  response.json({
    criteria: {
      failedAuthThreshold24h: 3,
      mutationBurstThreshold1h: 20,
      monitoredSensitiveActions: ["manual_coin_debit", "update_reward_config", "update_loyalty_config", "request_refund", "deactivate_customer", "update_role_permissions"],
    },
    failedAuthFlags: failedAuth.map((f) => ({ ipAddress: f.ipAddress ?? "unknown", eventType: f.eventType, count: f._count })),
    mutationBurstFlags: actorBurst.map((b) => ({ actorId: b.actorId, actorName: b.actorName, count: b._count })),
    sensitiveActions,
  });
});

// Controlled reversal for explicitly eligible non-financial modules only.
const REVERSIBLE_MODULES = new Set(["banners", "faqs", "marketing-offers", "customers", "website-settings"]);

superAdminGovernanceRouter.post("/activity/:id/reverse", async (request, response) => {
  const actor = await requirePermission(request, "audit.activity.read");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const activityId = uuidSchema.parse(request.params.id);
  const { reason, confirm } = z
    .object({ reason: reasonSchema, confirm: z.literal(true, { errorMap: () => ({ message: "Explicit confirmation is required." }) }) })
    .strict()
    .parse(request.body);
  void confirm;

  const reversal = await db.$transaction(async (tx) => {
    const original = found(await tx.adminActivityLog.findUnique({ where: { id: activityId } }), "Activity record not found.");
    if (!REVERSIBLE_MODULES.has(original.module)) {
      throw new ApiError(
        422,
        "REVERSAL_NOT_ALLOWED",
        `Changes in module "${original.module}" are irreversible or financial and cannot be automatically reversed.`,
      );
    }
    const prev = original.previousValue as Record<string, unknown> | null;
    if (!prev || typeof prev !== "object") {
      throw new ApiError(422, "NO_PREVIOUS_STATE", "No previous value recorded for this activity entry.");
    }

    if (original.module === "banners" && typeof prev.status === "string") {
      await tx.siteBanner.update({
        where: { id: original.entityId },
        data: { status: prev.status as "DRAFT" | "PUBLISHED" | "ARCHIVED", ...(typeof prev.headline === "string" ? { headline: prev.headline } : {}) },
      });
    } else if (original.module === "faqs" && typeof prev.status === "string") {
      await tx.faqItem.update({
        where: { id: original.entityId },
        data: { status: prev.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" },
      });
    } else if (original.module === "marketing-offers" && typeof prev.active === "boolean") {
      await tx.offer.update({ where: { id: original.entityId }, data: { active: prev.active } });
    } else if (original.module === "customers" && typeof prev.active === "boolean") {
      await tx.user.update({ where: { id: original.entityId }, data: { active: prev.active } });
    } else if (original.module === "website-settings") {
      await tx.websiteSetting.update({
        where: { id: "default" },
        data: {
          ...(typeof prev.announcement === "string" || prev.announcement === null ? { announcement: prev.announcement as string | null } : {}),
          ...(typeof prev.brandName === "string" ? { brandName: prev.brandName } : {}),
        },
      });
    } else {
      throw new ApiError(422, "REVERSAL_UNSUPPORTED", "Previous snapshot does not contain reversible fields.");
    }

    // Append-only: write a NEW audit entry rather than altering or deleting original history.
    return recordActivity(
      tx,
      {
        actorId: actor.actorId,
        actorName: actor.actorName,
        sessionId: actor.sessionId,
        ipAddress: clientIp(request),
        action: "reverse_change",
        module: original.module,
        entityId: original.entityId,
        approvalStatus: "approved",
        reason,
        requestId: randomUUID(),
      },
      original.newValue && typeof original.newValue === "object" ? (original.newValue as object) : null,
      { reversedActivityId: original.id, restoredValues: prev },
    );
  });

  response.status(201).json({ reversed: true, originalActivityId: activityId, reversalLog: reversal });
});

// Admin session revocation & per-admin activity history.
superAdminGovernanceRouter.post("/admins/:id/revoke-sessions", async (request, response) => {
  const actor = await requirePermission(request, "access.admin.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const targetId = uuidSchema.parse(request.params.id);
  const { reason } = z.object({ reason: reasonSchema }).strict().parse(request.body);

  const count = await db.$transaction(async (tx) => {
    const target = found(
      await tx.user.findUnique({ where: { id: targetId }, include: { roles: { include: { role: true } } } }),
      "Admin account not found.",
    );
    const roles = target.roles.map((r) => r.role.code);
    if (roles.includes(ROLE_CODES.SUPER_ADMIN) && targetId !== actor.actorId) {
      throw new ApiError(403, "SUPER_ADMIN_PROTECTED", "Cannot revoke another Super Admin's sessions.");
    }
    const revoked = await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "revoke_sessions", module: "admin-accounts", entityId: targetId, approvalStatus: "approved", reason, requestId: randomUUID() },
      { activeSessionsRevoked: 0 },
      { activeSessionsRevoked: revoked.count },
    );
    return revoked.count;
  });

  response.json({ revokedCount: count });
});

superAdminGovernanceRouter.get("/admins/:id/activity", async (request, response) => {
  await requirePermission(request, "audit.activity.read");
  const targetId = uuidSchema.parse(request.params.id);
  const items = await db.adminActivityLog.findMany({
    where: { actorId: targetId },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  response.json({ items });
});

// Role & Permission Matrix (strictly prevents escalating ADMIN into SUPER_ADMIN permissions!).
superAdminGovernanceRouter.get("/roles", async (request, response) => {
  await requirePermission(request, "access.roles.manage");
  const roles = await db.role.findMany({
    orderBy: { code: "asc" },
    include: { permissions: { include: { permission: true } } },
  });
  response.json({
    roles: roles.map((r) => ({ id: r.id, code: r.code, permissions: r.permissions.map((p) => p.permission.code).sort() })),
    allPermissions: [...ALL_PERMISSIONS],
    adminAssignablePermissions: [...ADMIN_PERMISSIONS],
    superAdminOnlyPermissions: [...SUPER_ADMIN_ONLY_PERMISSIONS],
  });
});

superAdminGovernanceRouter.put("/roles/ADMIN/permissions", async (request, response) => {
  const actor = await requirePermission(request, "access.roles.manage");
  requireCsrf(request, actor, process.env.NODE_ENV === "production");
  const { permissions, reason } = z
    .object({ permissions: z.array(z.string()).max(100), reason: reasonSchema })
    .strict()
    .parse(request.body);

  const superOnlySet = new Set<string>(SUPER_ADMIN_ONLY_PERMISSIONS);
  const forbidden = permissions.filter((code) => superOnlySet.has(code));
  if (forbidden.length > 0) {
    throw new ApiError(
      403,
      "PRIVILEGE_ESCALATION_BLOCKED",
      `Super Admin-only permissions cannot be assigned to ADMIN: ${forbidden.join(", ")}`,
    );
  }
  const validAdminSet = new Set<string>(ADMIN_PERMISSIONS);
  const cleanCodes = [...new Set(permissions.filter((c) => validAdminSet.has(c)))];

  const updated = await db.$transaction(async (tx) => {
    const role = await tx.role.findUniqueOrThrow({ where: { code: ROLE_CODES.ADMIN }, include: { permissions: { include: { permission: true } } } });
    const before = role.permissions.map((p) => p.permission.code).sort();
    const permRows = await tx.permission.findMany({ where: { code: { in: cleanCodes } } });

    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (permRows.length > 0) {
      await tx.rolePermission.createMany({
        data: permRows.map((p) => ({ roleId: role.id, permissionId: p.id })),
      });
    }

    await recordActivity(
      tx,
      { actorId: actor.actorId, actorName: actor.actorName, sessionId: actor.sessionId, ipAddress: clientIp(request), action: "update_role_permissions", module: "roles-permissions", entityId: role.id, approvalStatus: "approved", reason, requestId: randomUUID() },
      { permissions: before },
      { permissions: cleanCodes.sort() },
    );
    return { role: role.code, permissions: cleanCodes.sort() };
  });

  response.json(updated);
});

// Consolidated System Configuration snapshot.
superAdminGovernanceRouter.get("/system-config", async (request, response) => {
  await requirePermission(request, "settings.restricted");
  const [rewardConfig, loyaltyConfig, studioConfig, websiteSettings] = await Promise.all([
    db.$transaction((tx) => getRewardConfig(tx)),
    db.$transaction((tx) => getLoyaltyConfig(tx)),
    db.$transaction((tx) => ensureStudioConfig(tx)),
    db.websiteSetting.findUnique({ where: { id: "default" } }),
  ]);

  response.json({
    rewardConfig,
    loyaltyConfig,
    studioConfig,
    websiteSettings,
    integrations: {
      razorpayConfigured: isRazorpayConfigured(),
      codEnabled: isCodEnabled(),
      liveAiConfigured: isAiProviderConfigured(),
      emailWhatsappConfigured: false,
    },
  });
});
