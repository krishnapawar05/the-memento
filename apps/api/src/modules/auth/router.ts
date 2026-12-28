import { randomUUID } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError } from "../../http/errors.js";
import { recordSecurityEvent } from "../audit/activity.js";
import { getActiveSession, requireCsrf, requireOrigin } from "../access/staff-session.js";
import { createRateLimit } from "./rate-limit.js";
import { ROLE_CODES, ensureSystemRoles } from "./roles.js";
import { getStagingDemoConfig } from "./staging-demo.js";
import {
  CSRF_COOKIE,
  CUSTOMER_SESSION_MS,
  EMAIL_VERIFY_MS,
  PASSWORD_RESET_MS,
  STAFF_SESSION_MS,
  clearAuthCookies,
  clientIp,
  clientUserAgent,
  digestToken,
  digestsEqual,
  emailSchema,
  generateToken,
  hashPassword,
  passwordSchema,
  readCookie,
  setAuthCookies,
  verifyPassword,
} from "./security.js";

export const authRouter = Router();

authRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const registerRateLimit = createRateLimit({ windowMs: 15 * 60_000, max: 12, keyPrefix: "register" });
const loginRateLimit = createRateLimit({ windowMs: 15 * 60_000, max: 20, keyPrefix: "login", includeEmail: true });
const recoveryRateLimit = createRateLimit({ windowMs: 15 * 60_000, max: 10, keyPrefix: "recovery", includeEmail: true });
const tokenRateLimit = createRateLimit({ windowMs: 15 * 60_000, max: 20, keyPrefix: "token" });

const registerSchema = z
  .object({
    displayName: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();

const emailOnlySchema = z.object({ email: emailSchema }).strict();

const tokenSchema = z
  .object({
    token: z.string().trim().regex(/^[A-Za-z0-9_-]{32,128}$/, "Invalid token format."),
  })
  .strict();

const resetSchema = z
  .object({
    token: z.string().trim().regex(/^[A-Za-z0-9_-]{32,128}$/, "Invalid token format."),
    password: passwordSchema,
  })
  .strict();

function safeUser(user: {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  emailVerifiedAt: Date | null;
  marketingOptIn: boolean;
  whatsappOptIn: boolean;
  roles: Array<{ role: { code: string; permissions: Array<{ permission: { code: string } }> } }>;
}) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    phone: user.phone,
    emailVerifiedAt: user.emailVerifiedAt,
    marketingOptIn: user.marketingOptIn,
    whatsappOptIn: user.whatsappOptIn,
    roles: [...new Set(user.roles.map(({ role }) => role.code))],
    permissions: [
      ...new Set(user.roles.flatMap(({ role }) => role.permissions.map((grant) => grant.permission.code))),
    ],
  };
}

const userWithRolesSelect = {
  id: true,
  email: true,
  displayName: true,
  phone: true,
  passwordHash: true,
  active: true,
  emailVerifiedAt: true,
  marketingOptIn: true,
  whatsappOptIn: true,
  roles: {
    select: {
      role: {
        select: {
          code: true,
          permissions: { select: { permission: { select: { code: true } } } },
        },
      },
    },
  },
} as const;

authRouter.get("/session", async (request, response) => {
  const active = await getActiveSession(request);
  if (!active) {
    response.json({ authenticated: false });
    return;
  }
  const user = await db.user.findUnique({ where: { id: active.actorId }, select: userWithRolesSelect });
  if (!user || !user.active) {
    response.json({ authenticated: false });
    return;
  }
  const cookieCsrf = readCookie(request, CSRF_COOKIE);
  const csrfToken =
    cookieCsrf && active.csrfTokenDigest && digestsEqual(digestToken(cookieCsrf), active.csrfTokenDigest)
      ? cookieCsrf
      : null;

  response.json({
    authenticated: true,
    portal: active.audience,
    csrfToken,
    user: safeUser(user),
  });
});

authRouter.post("/register", registerRateLimit, async (request, response) => {
  requireOrigin(request);
  const data = registerSchema.parse(request.body);
  const requestId = randomUUID();
  const ip = clientIp(request);
  const ua = clientUserAgent(request);

  const existing = await db.user.findUnique({ where: { email: data.email }, select: { id: true } });
  const neutralMessage =
    "If this email address is eligible, your account has been created and a verification link is awaiting delivery.";

  if (existing) {
    // Perform password hashing work to reduce timing side-channel.
    await hashPassword(data.password);
    await recordSecurityEvent(db, {
      eventType: "auth.register.duplicate",
      outcome: "DENIED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: { reason: "email_already_registered" },
    });
    response.status(202).json({ message: neutralMessage, verificationRequired: true });
    return;
  }

  const passwordHash = await hashPassword(data.password);
  const verifyToken = generateToken();
  const tokenDigest = digestToken(verifyToken);

  await db.$transaction(async (tx) => {
    const { customer } = await ensureSystemRoles(tx);
    const created = await tx.user.create({
      data: {
        email: data.email,
        displayName: data.displayName,
        passwordHash,
        roles: { create: { roleId: customer.id } },
      },
      select: { id: true },
    });
    await tx.authToken.create({
      data: {
        userId: created.id,
        purpose: "EMAIL_VERIFY",
        tokenDigest,
        expiresAt: new Date(Date.now() + EMAIL_VERIFY_MS),
      },
    });
    await recordSecurityEvent(tx, {
      actorId: created.id,
      eventType: "auth.register",
      outcome: "SUCCEEDED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: { role: ROLE_CODES.CUSTOMER, deliveryStatus: "pending_email_provider" },
    });
  });

  response.status(202).json({ message: neutralMessage, verificationRequired: true });
});

authRouter.post("/verify-email", tokenRateLimit, async (request, response) => {
  requireOrigin(request);
  const { token } = tokenSchema.parse(request.body);
  const digest = digestToken(token);
  const now = new Date();
  const requestId = randomUUID();

  const record = await db.authToken.findUnique({
    where: { tokenDigest: digest },
    select: { id: true, userId: true, purpose: true, expiresAt: true, consumedAt: true },
  });

  if (!record || record.purpose !== "EMAIL_VERIFY" || record.consumedAt || record.expiresAt <= now) {
    await recordSecurityEvent(db, {
      eventType: "auth.email_verified",
      outcome: "FAILED",
      ipAddress: clientIp(request),
      userAgent: clientUserAgent(request),
      requestId,
      metadata: { reason: "invalid_or_expired_token" },
    });
    throw new ApiError(400, "INVALID_TOKEN", "This verification link is invalid or has expired.");
  }

  await db.$transaction(async (tx) => {
    const consumed = await tx.authToken.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) {
      throw new ApiError(400, "INVALID_TOKEN", "This verification link has already been used.");
    }
    await tx.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: now },
    });
    await recordSecurityEvent(tx, {
      actorId: record.userId,
      eventType: "auth.email_verified",
      outcome: "SUCCEEDED",
      ipAddress: clientIp(request),
      userAgent: clientUserAgent(request),
      requestId,
    });
  });

  response.json({ message: "Your email address has been verified. You can now sign in." });
});

authRouter.post("/verify-email/resend", recoveryRateLimit, async (request, response) => {
  requireOrigin(request);
  const { email } = emailOnlySchema.parse(request.body);
  const requestId = randomUUID();
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, active: true, emailVerifiedAt: true },
  });

  if (user && user.active && !user.emailVerifiedAt) {
    const verifyToken = generateToken();
    await db.$transaction(async (tx) => {
      await tx.authToken.updateMany({
        where: { userId: user.id, purpose: "EMAIL_VERIFY", consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await tx.authToken.create({
        data: {
          userId: user.id,
          purpose: "EMAIL_VERIFY",
          tokenDigest: digestToken(verifyToken),
          expiresAt: new Date(Date.now() + EMAIL_VERIFY_MS),
        },
      });
      await recordSecurityEvent(tx, {
        actorId: user.id,
        eventType: "auth.email_verify.requested",
        outcome: "SUCCEEDED",
        ipAddress: clientIp(request),
        userAgent: clientUserAgent(request),
        requestId,
        metadata: { deliveryStatus: "pending_email_provider" },
      });
    });
  }

  response.json({
    message: "If an unverified account matches that email, a new verification link has been queued for delivery.",
  });
});

async function handleLogin(
  request: Request,
  response: Response,
  audience: "customer" | "admin" | "super-admin",
) {
  requireOrigin(request, audience !== "customer" && process.env.NODE_ENV === "production");
  const data = loginSchema.parse(request.body);
  const requestId = randomUUID();
  const ip = clientIp(request);
  const ua = clientUserAgent(request);

  const user = await db.user.findUnique({ where: { email: data.email }, select: userWithRolesSelect });
  const passwordValid = await verifyPassword(data.password, user?.passwordHash);
  const roleCodes = user ? user.roles.map(({ role }) => role.code) : [];
  const portalAllowed =
    audience === "customer"
      ? true
      : audience === "admin"
        ? roleCodes.includes(ROLE_CODES.ADMIN) || roleCodes.includes(ROLE_CODES.SUPER_ADMIN)
        : roleCodes.includes(ROLE_CODES.SUPER_ADMIN);

  if (!user || !user.active || !passwordValid || !portalAllowed) {
    await recordSecurityEvent(db, {
      actorId: user?.id ?? null,
      eventType: "auth.login.failed",
      outcome: user && passwordValid && !portalAllowed ? "DENIED" : "FAILED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: {
        audience,
        reason: !user
          ? "unknown_account"
          : !user.active
            ? "inactive_account"
            : !passwordValid
              ? "bad_password"
              : "portal_role_denied",
      },
    });
    throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const maxAgeMs = audience === "customer" ? CUSTOMER_SESSION_MS : STAFF_SESSION_MS;
  const sessionToken = generateToken();
  const csrfToken = generateToken();
  const expiresAt = new Date(Date.now() + maxAgeMs);

  const session = await db.$transaction(async (tx) => {
    const created = await tx.session.create({
      data: {
        userId: user.id,
        tokenDigest: digestToken(sessionToken),
        csrfTokenDigest: digestToken(csrfToken),
        audience,
        ipAddress: ip,
        userAgent: ua,
        expiresAt,
      },
      select: { id: true },
    });
    await recordSecurityEvent(tx, {
      actorId: user.id,
      sessionId: created.id,
      eventType: "auth.login.succeeded",
      outcome: "SUCCEEDED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: { audience },
    });
    return created;
  });

  setAuthCookies(response, sessionToken, csrfToken, maxAgeMs);
  response.json({
    authenticated: true,
    portal: audience,
    sessionId: session.id,
    csrfToken,
    user: safeUser(user),
  });
}

authRouter.post("/login", loginRateLimit, (request, response) => handleLogin(request, response, "customer"));
authRouter.post("/admin/login", loginRateLimit, (request, response) => handleLogin(request, response, "admin"));
authRouter.post("/super-admin/login", loginRateLimit, (request, response) =>
  handleLogin(request, response, "super-admin"),
);

authRouter.post("/password/reset-request", recoveryRateLimit, async (request, response) => {
  requireOrigin(request);
  const { email } = emailOnlySchema.parse(request.body);
  const requestId = randomUUID();
  const ip = clientIp(request);
  const ua = clientUserAgent(request);

  const user = await db.user.findUnique({ where: { email }, select: { id: true, active: true } });
  if (user && user.active) {
    const resetToken = generateToken();
    await db.$transaction(async (tx) => {
      await tx.authToken.updateMany({
        where: { userId: user.id, purpose: "PASSWORD_RESET", consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await tx.authToken.create({
        data: {
          userId: user.id,
          purpose: "PASSWORD_RESET",
          tokenDigest: digestToken(resetToken),
          expiresAt: new Date(Date.now() + PASSWORD_RESET_MS),
        },
      });
      await recordSecurityEvent(tx, {
        actorId: user.id,
        eventType: "auth.password_reset.requested",
        outcome: "SUCCEEDED",
        ipAddress: ip,
        userAgent: ua,
        requestId,
        metadata: { deliveryStatus: "pending_email_provider" },
      });
    });
  } else {
    await recordSecurityEvent(db, {
      eventType: "auth.password_reset.requested",
      outcome: "FAILED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: { reason: "unknown_or_inactive_account" },
    });
  }

  response.json({
    message: "If an active account exists for that email, a password reset link has been queued for delivery.",
  });
});

authRouter.post("/password/reset", tokenRateLimit, async (request, response) => {
  requireOrigin(request);
  const { token, password } = resetSchema.parse(request.body);
  const now = new Date();
  const requestId = randomUUID();
  const ip = clientIp(request);
  const ua = clientUserAgent(request);

  const record = await db.authToken.findUnique({
    where: { tokenDigest: digestToken(token) },
    select: { id: true, userId: true, purpose: true, expiresAt: true, consumedAt: true },
  });

  if (!record || record.purpose !== "PASSWORD_RESET" || record.consumedAt || record.expiresAt <= now) {
    await recordSecurityEvent(db, {
      eventType: "auth.password_reset.completed",
      outcome: "FAILED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
      metadata: { reason: "invalid_or_expired_token" },
    });
    throw new ApiError(400, "INVALID_TOKEN", "This password reset link is invalid or has expired.");
  }

  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const consumed = await tx.authToken.updateMany({
      where: { id: record.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (consumed.count !== 1) {
      throw new ApiError(400, "INVALID_TOKEN", "This password reset link has already been used.");
    }
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    // Revoke all active sessions after password reset.
    await tx.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    await recordSecurityEvent(tx, {
      actorId: record.userId,
      eventType: "auth.password_reset.completed",
      outcome: "SUCCEEDED",
      ipAddress: ip,
      userAgent: ua,
      requestId,
    });
  });

  clearAuthCookies(response);
  response.json({ message: "Your password has been reset. Please sign in with your new password." });
});

authRouter.get("/demo-config", async (_request, response) => {
  response.json(await getStagingDemoConfig());
});

authRouter.post("/logout", async (request, response) => {
  const active = await getActiveSession(request);
  if (active) {
    requireCsrf(request, active);
    await db.$transaction(async (tx) => {
      await tx.session.update({ where: { id: active.sessionId }, data: { revokedAt: new Date() } });
      await recordSecurityEvent(tx, {
        actorId: active.actorId,
        sessionId: active.sessionId,
        eventType: "auth.logout",
        outcome: "SUCCEEDED",
        ipAddress: clientIp(request),
        userAgent: clientUserAgent(request),
        requestId: randomUUID(),
      });
    });
  }
  clearAuthCookies(response);
  response.json({ authenticated: false });
});
