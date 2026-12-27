import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { db } from "../src/db.js";
import { ensureSystemRoles } from "../src/modules/auth/roles.js";
import { hashPassword } from "../src/modules/auth/security.js";
import { recordSecurityEvent } from "../src/modules/audit/activity.js";

async function configure() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.hostname !== "127.0.0.1" || url.port !== "55483" || url.pathname !== "/memento_phase02" ||
      process.env.RAILWAY_ENVIRONMENT_ID || (process.env.NODE_ENV && process.env.NODE_ENV !== "development")) {
    throw new Error("Demo accounts require the managed local development database.");
  }

  const enabled = !process.argv.includes("--disable");
  const envFile = new URL("../../web/.env.development.local", import.meta.url);
  const original = await readFile(envFile, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return "";
  });
  const otherSettings = original.replace(/^LOCAL_DEMO_PASSWORD=.*(?:\r?\n|$)/gm, "");
  const password = "Tm9" + randomBytes(12).toString("base64url");
  const accounts = [
    ["customer", "Customer", "customer"],
    ["admin", "Admin", "admin"],
    ["super-admin", "Super Admin", "superAdmin"],
  ] as const;
  await db.$transaction(async tx => {
    const roles = enabled ? await ensureSystemRoles(tx) : null;
    for (const [slug, name, role] of accounts) {
      const email = "demo-" + slug + "@memento.test";
      const existing = await tx.user.findUnique({ where: { email }, include: { roles: true } });
      if (existing) {
        const demo = await tx.auditLog.findFirst({ where: { actorId: existing.id, eventType: "dev.demo.created" } });
        if (!demo || (roles && (existing.roles.length !== 1 || existing.roles[0]?.roleId !== roles[role].id))) {
          throw new Error("Refusing to change an unrelated or reassigned account.");
        }
      }
      if (!existing && !enabled) continue;
      const data = { active: enabled, passwordHash: enabled ? await hashPassword(password) : null };
      const user = existing
        ? await tx.user.update({ where: { id: existing.id }, data })
        : await tx.user.create({ data: { ...data, email, displayName: "Demo " + name, emailVerifiedAt: new Date(),
            roles: { create: { roleId: roles![role].id } } } });
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await recordSecurityEvent(tx, {
        actorId: user.id, requestId: randomUUID(), outcome: "SUCCEEDED",
        eventType: !existing ? "dev.demo.created" : enabled ? "dev.demo.rotated" : "dev.demo.disabled",
        metadata: { role, method: "local_cli" },
      });
    }
  }, { timeout: 15000 });
  const setting = enabled ? "LOCAL_DEMO_PASSWORD=" + password + "\n" : "";
  await writeFile(envFile, setting + otherSettings, { mode: 0o600 });
  console.info(enabled ? "Local demo accounts ready. Open the Vite login page." : "Demo accounts and sessions disabled.");
}

configure().catch(error => {
  console.error(error instanceof Error ? error.message : "Demo configuration failed.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
