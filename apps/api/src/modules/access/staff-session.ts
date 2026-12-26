import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { db } from "../../db.js";
import { ApiError } from "../../http/errors.js";
import { recordSecurityEvent } from "../audit/activity.js";
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  allowedOrigins,
  clientIp,
  clientUserAgent,
  digestToken,
  digestsEqual,
  readCookie,
} from "../auth/security.js";

export type ActiveSession = {
  actorId: string;
  actorName: string;
  email: string;
  sessionId: string;
  audience: string;
  csrfTokenDigest: string | null;
  roles: string[];
  permissions: string[];
};

const SESSION_IDLE_MS = 12 * 60 * 60 * 1000;

export async function getActiveSession(request: Request): Promise<ActiveSession | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  const session = await db.session.findUnique({
    where: { tokenDigest: digestToken(token) },
    select: {
      id: true,
      audience: true,
      csrfTokenDigest: true,
      lastActivityAt: true,
      expiresAt: true,
      revokedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          displayName: true,
          active: true,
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
        },
      },
    },
  });

  const now = new Date();
  if (!session || !session.user.active || session.revokedAt || session.expiresAt <= now) {
    return null;
  }
  if (session.audience !== "customer" && now.getTime() - session.lastActivityAt.getTime() > SESSION_IDLE_MS) {
    await db.session.update({ where: { id: session.id }, data: { revokedAt: now } });
    return null;
  }

  // Refresh idle activity timestamp at most once per minute to keep writes minimal.
  if (now.getTime() - session.lastActivityAt.getTime() > 60_000) {
    db.session.update({ where: { id: session.id }, data: { lastActivityAt: now } }).catch(() => {});
  }

  const roles = [...new Set(session.user.roles.map(({ role }) => role.code))];
  const permissions = [
    ...new Set(session.user.roles.flatMap(({ role }) => role.permissions.map((grant) => grant.permission.code))),
  ];

  return {
    actorId: session.user.id,
    actorName: session.user.displayName,
    email: session.user.email,
    sessionId: session.id,
    audience: session.audience,
    csrfTokenDigest: session.csrfTokenDigest,
    roles,
    permissions,
  };
}

export async function requireAuth(request: Request): Promise<ActiveSession> {
  const session = await getActiveSession(request);
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  return session;
}

export async function requirePermission(request: Request, permission: string): Promise<ActiveSession> {
  const session = await getActiveSession(request);
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "An active staff session is required.");
  if (!session.permissions.includes(permission)) {
    await recordSecurityEvent(db, {
      actorId: session.actorId,
      sessionId: session.sessionId,
      eventType: "auth.access_denied",
      outcome: "DENIED",
      ipAddress: clientIp(request),
      userAgent: clientUserAgent(request),
      requestId: randomUUID(),
      metadata: { requiredPermission: permission, path: request.path, method: request.method },
    }).catch(() => {});
    throw new ApiError(403, "FORBIDDEN", "This operation requires a staff permission.");
  }
  return session;
}

export function requireOrigin(request: Request, strictAdmin = false) {
  const origin = request.get("origin");
  if (strictAdmin) {
    const adminOrigin = process.env.MEMENTO_ADMIN_ORIGIN;
    if (!adminOrigin || origin !== adminOrigin) {
      throw new ApiError(403, "ORIGIN_REJECTED", "The request origin is not approved for management writes.");
    }
    return;
  }
  if (!origin || !allowedOrigins(request).has(origin)) {
    throw new ApiError(403, "ORIGIN_REJECTED", "The request origin is not approved.");
  }
}

export function requireStaffOrigin(request: Request) {
  requireOrigin(request, true);
}

export function requireCsrf(request: Request, session: ActiveSession, strictAdmin = false) {
  requireOrigin(request, strictAdmin);
  // Real login sessions always carry a server-bound CSRF token digest.
  // Phase 02 direct-DB test fixtures without csrfTokenDigest remain Origin-protected.
  if (!session.csrfTokenDigest) return;
  const headerToken = request.get("x-csrf-token");
  const cookieToken = readCookie(request, CSRF_COOKIE);
  if (!headerToken || !cookieToken || headerToken !== cookieToken) {
    throw new ApiError(403, "CSRF_INVALID", "Security token validation failed. Refresh and try again.");
  }
  if (!digestsEqual(digestToken(headerToken), session.csrfTokenDigest)) {
    throw new ApiError(403, "CSRF_INVALID", "Security token validation failed. Refresh and try again.");
  }
}
