import { randomBytes, randomUUID } from "node:crypto";
import { db } from "../../db.js";
import { recordSecurityEvent } from "../audit/activity.js";
import { ensureSystemRoles } from "./roles.js";
import { hashPassword, passwordSchema } from "./security.js";

const DEMO_ACCOUNTS = [
  { label: "Customer", slug: "customer", roleKey: "customer", endpoint: "/auth/login", destination: "/account" },
  { label: "Admin", slug: "admin", roleKey: "admin", endpoint: "/auth/admin/login", destination: "/admin" },
  { label: "Super Admin", slug: "super-admin", roleKey: "superAdmin", endpoint: "/auth/super-admin/login", destination: "/super-admin" },
] as const;

let runtimePassword: string | null = null;
let readyPromise: Promise<void> | null = null;
let provisioned = false;

/**
 * Strictly opt-in staging demo login.
 * Never activates in production, read-only preview, or test runs,
 * and never activates unless both MEMENTO_SHOW_FIXTURES and MEMENTO_ENABLE_DEMO_LOGIN are "true".
 */
export function isStagingDemoEnabled(): boolean {
  const env = process.env.NODE_ENV ?? "development";
  if (env === "production" || env === "preview" || env === "test") return false;
  return (
    process.env.MEMENTO_SHOW_FIXTURES === "true" &&
    process.env.MEMENTO_ENABLE_DEMO_LOGIN === "true"
  );
}

function getOrCreatePassword(): string {
  if (runtimePassword) return runtimePassword;
  const configured = process.env.MEMENTO_DEMO_PASSWORD;
  if (configured && passwordSchema.safeParse(configured).success) {
    runtimePassword = configured;
    return runtimePassword;
  }
  runtimePassword = "Tm9" + randomBytes(12).toString("base64url");
  return runtimePassword;
}

export async function ensureStagingDemoAccounts(): Promise<void> {
  if (!isStagingDemoEnabled() || provisioned) return;
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    const password = getOrCreatePassword();
    const passwordHash = await hashPassword(password);

    await db.$transaction(
      async (tx) => {
        const roles = await ensureSystemRoles(tx);
        for (const account of DEMO_ACCOUNTS) {
          const email = `demo-${account.slug}@memento.test`;
          const existing = await tx.user.findUnique({
            where: { email },
            include: { roles: true },
          });
          if (existing) {
            const demoAudit = await tx.auditLog.findFirst({
              where: { actorId: existing.id, eventType: "dev.demo.created" },
            });
            const roleId = roles[account.roleKey].id;
            if (!demoAudit || existing.roles.length !== 1 || existing.roles[0]?.roleId !== roleId) {
              throw new Error(`Refusing to modify unrelated or reassigned account ${email}.`);
            }
            await tx.user.update({
              where: { id: existing.id },
              data: { active: true, passwordHash },
            });
            await tx.session.updateMany({
              where: { userId: existing.id, revokedAt: null },
              data: { revokedAt: new Date() },
            });
            await recordSecurityEvent(tx, {
              actorId: existing.id,
              requestId: randomUUID(),
              outcome: "SUCCEEDED",
              eventType: "dev.demo.rotated",
              metadata: { role: account.roleKey, method: "staging_startup" },
            });
          } else {
            const created = await tx.user.create({
              data: {
                email,
                displayName: `Demo ${account.label}`,
                passwordHash,
                active: true,
                emailVerifiedAt: new Date(),
                roles: { create: { roleId: roles[account.roleKey].id } },
              },
              select: { id: true },
            });
            await recordSecurityEvent(tx, {
              actorId: created.id,
              requestId: randomUUID(),
              outcome: "SUCCEEDED",
              eventType: "dev.demo.created",
              metadata: { role: account.roleKey, method: "staging_startup" },
            });
          }
        }
      },
      { timeout: 15_000 },
    );

    provisioned = true;
    console.info("Staging demo accounts ready (Customer, Admin, Super Admin). Disable in production.");
  })().finally(() => {
    readyPromise = null;
  });

  return readyPromise;
}

export type StagingDemoConfigResponse =
  | { enabled: false }
  | {
      enabled: true;
      label: string;
      password: string;
      roles: ReadonlyArray<{
        label: string;
        slug: string;
        email: string;
        endpoint: string;
        destination: string;
      }>;
    };

export async function getStagingDemoConfig(): Promise<StagingDemoConfigResponse> {
  if (!isStagingDemoEnabled()) {
    return { enabled: false };
  }
  await ensureStagingDemoAccounts();
  return {
    enabled: true,
    label: "Staging demo",
    password: getOrCreatePassword(),
    roles: DEMO_ACCOUNTS.map((a) => ({
      label: a.label,
      slug: a.slug,
      email: `demo-${a.slug}@memento.test`,
      endpoint: a.endpoint,
      destination: a.destination,
    })),
  };
}
