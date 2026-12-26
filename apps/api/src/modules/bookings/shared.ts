import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";

export const DEFAULT_SLOTS = [
  { startTime: "09:00", endTime: "12:00", label: "Morning (09:00–12:00)" },
  { startTime: "13:00", endTime: "16:00", label: "Afternoon (13:00–16:00)" },
  { startTime: "17:00", endTime: "20:00", label: "Golden hour (17:00–20:00)" },
] as const;

export function advancePercent(): number {
  const raw = Number(process.env.MEMENTO_BOOKING_ADVANCE_PERCENT ?? 30);
  if (!Number.isFinite(raw) || raw < 1 || raw > 100) return 30;
  return Math.round(raw);
}

export function holdMinutes(): number {
  const raw = Number(process.env.MEMENTO_BOOKING_HOLD_MINUTES ?? 30);
  if (!Number.isFinite(raw) || raw < 5 || raw > 240) return 30;
  return Math.round(raw);
}

export function generateBookingNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `BKG-${stamp}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function isValidFutureOrTodayDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(dateStr + "T00:00:00Z");
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateStr) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dateStr >= today;
}

export async function ensureDefaultResource(tx: Prisma.TransactionClient) {
  return tx.bookingResource.upsert({
    where: { code: "main-studio" },
    update: {},
    create: { code: "main-studio", name: "Main Studio Team", active: true },
  });
}

/**
 * Releases expired PENDING_HOLD allocations so abandoned holds never lock calendar slots.
 */
export async function releaseExpiredBookingHolds(tx: Prisma.TransactionClient, now = new Date()) {
  const expired = await tx.bookingAllocation.findMany({
    where: { status: "HELD", expiresAt: { lte: now } },
    select: { id: true, bookingId: true },
  });
  if (expired.length === 0) return 0;

  await tx.bookingAllocation.updateMany({
    where: { id: { in: expired.map((e) => e.id) }, status: "HELD" },
    data: { status: "RELEASED" },
  });
  await tx.booking.updateMany({
    where: { id: { in: expired.map((e) => e.bookingId) }, bookingStatus: "PENDING_HOLD" },
    data: { bookingStatus: "CANCELLED" },
  });
  return expired.length;
}
