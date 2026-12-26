import "dotenv/config";
import { randomUUID } from "node:crypto";
import { db } from "../src/db.js";
import { recordSecurityEvent } from "../src/modules/audit/activity.js";
import { ensureSystemRoles } from "../src/modules/auth/roles.js";
import { emailSchema, hashPassword, passwordSchema } from "../src/modules/auth/security.js";

async function provision() {
  const emailRaw = process.env.SUPER_ADMIN_EMAIL;
  const nameRaw = process.env.SUPER_ADMIN_NAME;
  const passwordRaw = process.env.SUPER_ADMIN_PASSWORD;

  if (!emailRaw || !nameRaw || !passwordRaw) {
    throw new Error(
      "Set SUPER_ADMIN_EMAIL, SUPER_ADMIN_NAME and SUPER_ADMIN_PASSWORD in the environment. No hardcoded credentials are permitted.",
    );
  }

  const email = emailSchema.parse(emailRaw);
  const displayName = nameRaw.trim();
  if (displayName.length < 2 || displayName.length > 120) {
    throw new Error("SUPER_ADMIN_NAME must be between 2 and 120 characters.");
  }
  const password = passwordSchema.parse(passwordRaw);
  const passwordHash = await hashPassword(password);

  await db.$transaction(async (tx) => {
    const { superAdmin } = await ensureSystemRoles(tx);
    const existing = await tx.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      throw new Error("An account with SUPER_ADMIN_EMAIL already exists. Provisioning refuses to overwrite existing accounts.");
    }
    const created = await tx.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        emailVerifiedAt: new Date(),
        roles: { create: { roleId: superAdmin.id } },
      },
      select: { id: true },
    });
    await recordSecurityEvent(tx, {
      actorId: created.id,
      eventType: "access.super_admin.provisioned",
      outcome: "SUCCEEDED",
      requestId: randomUUID(),
      metadata: { method: "cli_env_provisioning" },
    });
    console.info("Initial Super Admin provisioned successfully (id=%s).", created.id);
  });
}

provision()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Provisioning failed.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
