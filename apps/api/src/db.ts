import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __mementoPrisma?: PrismaClient;
};

export const db = globalForPrisma.__mementoPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__mementoPrisma = db;
}
