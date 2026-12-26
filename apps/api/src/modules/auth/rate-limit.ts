import type { RequestHandler } from "express";
import { clientIp } from "./security.js";

type Bucket = { count: number; resetAt: number };

export function createRateLimit(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  includeEmail?: boolean;
}): RequestHandler {
  const buckets = new Map<string, Bucket>();

  return (request, response, next) => {
    const now = Date.now();
    // Periodically prune expired buckets to bound memory.
    if (buckets.size > 5000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(key);
      }
    }

    const emailPart =
      options.includeEmail && typeof request.body?.email === "string"
        ? ":" + request.body.email.trim().toLowerCase().slice(0, 120)
        : "";
    const key = `${options.keyPrefix}:${clientIp(request)}${emailPart}`;
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (existing.count >= options.max) {
      const retrySeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      response.set("Retry-After", String(retrySeconds));
      response.status(429).json({
        error: { code: "RATE_LIMITED", message: "Too many attempts. Please wait and try again." },
      });
      return;
    }
    existing.count += 1;
    next();
  };
}
