import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";

export const SESSION_COOKIE = "memento_session";
export const CSRF_COOKIE = "memento_csrf";
export const CUSTOMER_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export const STAFF_SESSION_MS = 12 * 60 * 60 * 1000;
export const EMAIL_VERIFY_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_RESET_MS = 30 * 60 * 1000;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .refine((val) => /[a-z]/.test(val), "Include at least one lowercase letter.")
  .refine((val) => /[A-Z]/.test(val), "Include at least one uppercase letter.")
  .refine((val) => /[0-9]/.test(val), "Include at least one number.");

function deriveKey(password: string, salt: Buffer, n = SCRYPT_N, r = SCRYPT_R, p = SCRYPT_P): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveKey(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

let cachedDummyHash: Promise<string> | undefined;
function dummyHash() {
  cachedDummyHash ??= hashPassword(randomBytes(24).toString("base64url"));
  return cachedDummyHash;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const candidate = stored ?? (await dummyHash());
  const parts = candidate.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p) || !saltHex || !hashHex) return false;
  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const derived = await deriveKey(password, salt, n, r, p);
    const match = expected.length === derived.length && timingSafeEqual(expected, derived);
    return Boolean(stored) && match;
  } catch {
    return false;
  }
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function digestToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function digestsEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  return bufA.length === 32 && bufB.length === 32 && timingSafeEqual(bufA, bufB);
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) return part.slice(idx + 1).trim();
  }
  return undefined;
}

function isSecureCookie(): boolean {
  return process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);
}

export function setAuthCookies(response: Response, sessionToken: string, csrfToken: string, maxAgeMs: number) {
  const secure = isSecureCookie();
  response.cookie(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: maxAgeMs,
  });
  response.cookie(CSRF_COOKIE, csrfToken, {
    httpOnly: false,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: maxAgeMs,
  });
}

export function clearAuthCookies(response: Response) {
  const secure = isSecureCookie();
  response.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: "lax", secure, path: "/" });
  response.clearCookie(CSRF_COOKIE, { httpOnly: false, sameSite: "lax", secure, path: "/" });
}

export function clientIp(request: Request): string {
  const ip = request.ip ?? request.socket.remoteAddress ?? "unknown";
  return ip.slice(0, 64);
}

export function clientUserAgent(request: Request): string | null {
  const ua = request.get("user-agent");
  return ua ? ua.slice(0, 240) : null;
}

function normalizeOrigin(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/\/+$/, "");
  return trimmed || null;
}

const LOCAL_DEV_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

function isLocalDevOrigin(origin: string | null | undefined): origin is string {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "http:" && LOCAL_DEV_HOSTS.has(parsed.hostname) && parsed.origin === origin;
  } catch {
    return false;
  }
}

export function allowedOrigins(request: Request): Set<string> {
  const set = new Set<string>();
  const adminOrigin = normalizeOrigin(process.env.MEMENTO_ADMIN_ORIGIN);
  const appOrigin = normalizeOrigin(process.env.MEMENTO_APP_ORIGIN);
  if (adminOrigin) set.add(adminOrigin);
  if (appOrigin) set.add(appOrigin);

  // Fallback for initial single-origin Render deployments before explicit custom origins are set.
  if (!adminOrigin && !appOrigin && process.env.RENDER_EXTERNAL_URL) {
    try {
      const parsed = new URL(process.env.RENDER_EXTERNAL_URL.trim());
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        set.add(parsed.origin);
      }
    } catch {
      // Ignore malformed RENDER_EXTERNAL_URL values.
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const host = request.get("host");
    if (host) {
      set.add(`${request.protocol}://${host}`);
    }
    if (!process.env.RENDER) {
      set.add("http://127.0.0.1:5173");
      set.add("http://localhost:5173");
      const reqOrigin = normalizeOrigin(request.get("origin"));
      if (isLocalDevOrigin(reqOrigin)) {
        set.add(reqOrigin);
      }
    }
  }
  return set;
}
