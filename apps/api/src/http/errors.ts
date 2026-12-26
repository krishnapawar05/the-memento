import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function found<T>(result: T | null, message: string): T {
  if (result === null) throw new ApiError(404, "NOT_FOUND", message);
  return result;
}

export const handleApiError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ApiError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    const message =
      issue?.path.length && issue.message
        ? `${String(issue.path[0]).charAt(0).toUpperCase()}${String(issue.path[0]).slice(1)}: ${issue.message}`
        : issue?.message || "Check the supplied fields and try again.";
    response.status(400).json({ error: { code: "INVALID_REQUEST", message } });
    return;
  }
  if (error instanceof SyntaxError) {
    response.status(400).json({ error: { code: "INVALID_REQUEST", message: "Check the supplied fields and try again." } });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002" || error.code === "P2034") {
      response.status(409).json({ error: { code: "CONFLICT", message: "The content conflicts with a saved record. Refresh and try again." } });
      return;
    }
    if (error.code === "P2003" || error.code === "P2004") {
      response.status(422).json({ error: { code: "INVALID_REFERENCE", message: "A linked record or content value is invalid." } });
      return;
    }
    if (error.code === "P1001" || error.code === "P1002" || error.code === "P1008" || error.code === "P1017" || error.code === "P2024") {
      response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "The database is temporarily unavailable. Please try again shortly." } });
      return;
    }
    if (error.code === "P2021" || error.code === "P2022") {
      console.error("Prisma schema mismatch:", error.code);
      const message =
        process.env.NODE_ENV === "production"
          ? "The database is temporarily unavailable. Please try again shortly."
          : "Database schema is out of date. Run npm run db:migrate.";
      response.status(503).json({ error: { code: "DATABASE_SCHEMA_OUTDATED", message } });
      return;
    }
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    response.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "The database is temporarily unavailable. Please try again shortly." } });
    return;
  }
  if (typeof error === "object" && error !== null && "status" in error && error.status === 413) {
    response.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request is too large." } });
    return;
  }
  const code =
    error instanceof Prisma.PrismaClientKnownRequestError
      ? error.code
      : error instanceof Error
        ? error.name
        : "Unknown";
  console.error("Unhandled API error", code);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } });
};
