import { Prisma, type AdminActivityLog, type AuditLog } from "@prisma/client";

type AuditFields = Pick<
  AdminActivityLog,
  "actorId" | "actorName" | "sessionId" | "action" | "module" | "entityId" | "approvalStatus" | "reason" | "requestId"
> & { ipAddress?: string | null };

type SecurityEventFields = Pick<AuditLog, "eventType" | "outcome" | "requestId"> & {
  actorId?: string | null;
  sessionId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
};

const SENSITIVE_KEY = /^(password|passwordhash|token|tokendigest|csrftoken|csrftokendigest|cookie|set-cookie|secret|authorization|apikey|api_key)$/i;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      clean[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redact(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

function snapshot(value: object | null): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (!value) return Prisma.DbNull;
  return JSON.parse(JSON.stringify(redact(value))) as Prisma.InputJsonValue;
}

export function recordActivity(
  transaction: Prisma.TransactionClient,
  fields: AuditFields,
  previous: object | null,
  next: object,
) {
  return transaction.adminActivityLog.create({
    data: {
      ...fields,
      ipAddress: fields.ipAddress ?? null,
      previousValue: snapshot(previous),
      newValue: snapshot(next),
    },
  });
}

export function recordSecurityEvent(
  client: Prisma.TransactionClient | typeof import("../../db.js").db,
  fields: SecurityEventFields,
) {
  return client.auditLog.create({
    data: {
      actorId: fields.actorId ?? null,
      sessionId: fields.sessionId ?? null,
      eventType: fields.eventType,
      outcome: fields.outcome,
      ipAddress: fields.ipAddress ?? null,
      userAgent: fields.userAgent ? fields.userAgent.slice(0, 240) : null,
      requestId: fields.requestId,
      metadata: fields.metadata ? snapshot(fields.metadata) : Prisma.DbNull,
    },
  });
}
