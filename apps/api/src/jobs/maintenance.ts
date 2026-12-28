import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { processNotificationQueue } from "../modules/notifications/service.js";
import { expireDueCoins } from "../modules/rewards/ledger.js";

const GAME_SESSION_TTL_MS = 30 * 60 * 1000;

export type MaintenanceSummary = {
  startedAt: string;
  finishedAt: string;
  expiredGameSessions: number;
  walletsCheckedForExpiry: number;
  coinsExpired: number;
  notificationsProcessed: number;
  notificationsAwaitingCredentials: number;
};

let inFlight = false;

/**
 * Runs one idempotent, restart-safe maintenance pass using existing PostgreSQL state:
 * 1. Marks abandoned game sessions older than 30 minutes as EXPIRED.
 * 2. Runs FEFO coin expiration on wallets that have due unprocessed credit rows.
 * 3. Runs the notification queue honestly (never fakes email/WhatsApp delivery).
 *
 * Uses Serializable transactions and unique idempotency keys so concurrent runs
 * across multiple Render instances cannot double-expire coins or duplicate sends.
 */
export async function runMaintenancePass(): Promise<MaintenanceSummary | null> {
  if (inFlight) return null;
  inFlight = true;
  const startedAt = new Date();
  try {
    const expiryCutoff = new Date(Date.now() - GAME_SESSION_TTL_MS);
    const expiredGames = await db.gameSession.updateMany({
      where: { status: "STARTED", startedAt: { lte: expiryCutoff } },
      data: { status: "EXPIRED" },
    });

    const dueUsers = await db.coinTransaction.findMany({
      where: { direction: "CREDIT", expiredProcessed: false, expiresAt: { lte: new Date() } },
      select: { userId: true },
      distinct: ["userId"],
      take: 50,
    });

    let coinsExpired = 0;
    for (const { userId } of dueUsers) {
      coinsExpired += await db.$transaction(
        (tx) => expireDueCoins(tx, userId),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }

    const notif = await db.$transaction((tx) => processNotificationQueue(tx));

    return {
      startedAt: startedAt.toISOString(),
      finishedAt: new Date().toISOString(),
      expiredGameSessions: expiredGames.count,
      walletsCheckedForExpiry: dueUsers.length,
      coinsExpired,
      notificationsProcessed: notif.processed,
      notificationsAwaitingCredentials: notif.awaitingCredentials,
    };
  } finally {
    inFlight = false;
  }
}

export function startMaintenanceScheduler(): () => void {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.NODE_ENV === "preview" ||
    process.env.MEMENTO_DISABLE_JOBS === "true"
  ) {
    return () => {};
  }

  const parsed = Number(process.env.MEMENTO_MAINTENANCE_INTERVAL_MS ?? 300_000);
  const intervalMs = Number.isFinite(parsed) && parsed >= 30_000 ? parsed : 300_000;

  const timer = setInterval(() => {
    void runMaintenancePass()
      .then((summary) => {
        if (summary && (summary.coinsExpired > 0 || summary.expiredGameSessions > 0 || summary.notificationsProcessed > 0)) {
          console.info(
            "Maintenance pass: expiredGames=%d coinsExpired=%d notifications=%d",
            summary.expiredGameSessions,
            summary.coinsExpired,
            summary.notificationsProcessed,
          );
        }
      })
      .catch((error: unknown) => {
        console.error("Maintenance pass failed:", error instanceof Error ? error.name : "Unknown");
      });
  }, intervalMs);
  timer.unref();

  return () => clearInterval(timer);
}
