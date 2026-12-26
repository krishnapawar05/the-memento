import type { Prisma } from "@prisma/client";

export const ROLE_CODES = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
  SUPER_ADMIN: "SUPER_ADMIN",
} as const;

export const ADMIN_PERMISSIONS = [
  "photography.manage",
  "portfolio.manage",
  "gallery.manage",
  "feedback.moderate",
  "support.manage",
  "content.edit",
  "catalog.manage",
  "inventory.adjust",
  "booking.manage",
  "booking.approve",
  "studio.configure",
  "studio.activity.read",
  "orders.operate",
  "payments.read",
  "refunds.approve",
  "customers.read",
  "customers.manage",
  "rewards.manage",
  "marketing.manage",
  "settings.operational",
] as const;

export const SUPER_ADMIN_ONLY_PERMISSIONS = [
  "settings.restricted",
  "access.admin.manage",
  "access.roles.manage",
  "audit.activity.read",
  "audit.security.read",
] as const;

export const ALL_PERMISSIONS = [...ADMIN_PERMISSIONS, ...SUPER_ADMIN_ONLY_PERMISSIONS] as const;

export async function ensureSystemRoles(tx: Prisma.TransactionClient) {
  for (const code of ALL_PERMISSIONS) {
    await tx.permission.upsert({ where: { code }, update: {}, create: { code } });
  }
  const permissions = await tx.permission.findMany({ where: { code: { in: [...ALL_PERMISSIONS] } } });
  const permByCode = new Map(permissions.map((perm) => [perm.code, perm.id]));

  const customer = await tx.role.upsert({
    where: { code: ROLE_CODES.CUSTOMER },
    update: {},
    create: { code: ROLE_CODES.CUSTOMER },
  });
  const admin = await tx.role.upsert({
    where: { code: ROLE_CODES.ADMIN },
    update: {},
    create: { code: ROLE_CODES.ADMIN },
  });
  const superAdmin = await tx.role.upsert({
    where: { code: ROLE_CODES.SUPER_ADMIN },
    update: {},
    create: { code: ROLE_CODES.SUPER_ADMIN },
  });

  for (const code of ADMIN_PERMISSIONS) {
    const permissionId = permByCode.get(code);
    if (!permissionId) continue;
    await tx.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: admin.id, permissionId } },
      update: {},
      create: { roleId: admin.id, permissionId },
    });
  }

  for (const code of ALL_PERMISSIONS) {
    const permissionId = permByCode.get(code);
    if (!permissionId) continue;
    await tx.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdmin.id, permissionId } },
      update: {},
      create: { roleId: superAdmin.id, permissionId },
    });
  }

  return { customer, admin, superAdmin };
}
