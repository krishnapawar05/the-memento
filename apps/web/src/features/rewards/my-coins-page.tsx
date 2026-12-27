import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/forms";
import { AccountShell } from "@/features/account/account-pages";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";

type CoinsResponse = {
  wallet: {
    balance: number;
    totalEarned: number;
    totalRedeemed: number;
    totalExpired: number;
    estimatedValueMinor: number;
  };
  config: {
    coinValueMinor: number;
    minRedeemCoins: number;
    maxCoinsPerOrder: number;
    coinExpiryDays: number;
    isFixtureDefault: boolean;
  };
  transactions: Array<{
    id: string;
    type: string;
    direction: "CREDIT" | "DEBIT";
    amount: number;
    balanceAfter: number;
    source: string;
    reason: string | null;
    expiresAt: string | null;
    createdAt: string;
  }>;
  pagination?: { page: number; limit: number; total: number; pages: number };
};

type HistoryResponse = {
  videoSessions: Array<{
    id: string;
    status: string;
    watchedSeconds: number;
    startedAt: string;
    campaign: { title: string; rewardCoins: number };
  }>;
  gameSessions: Array<{
    id: string;
    gameType: string;
    status: string;
    score: number | null;
    rewardCoins: number;
    startedAt: string;
  }>;
};

const TX_TYPE_OPTIONS = [
  "",
  "EARN_PURCHASE",
  "EARN_VIDEO",
  "EARN_GAME",
  "EARN_REVIEW",
  "EARN_CAMPAIGN",
  "EARN_REFERRAL",
  "ADMIN_CREDIT",
  "ADMIN_DEBIT",
  "RESERVE_ORDER",
  "REDEEM_ORDER",
  "REVERSE_ORDER",
  "EXPIRE",
] as const;

function fmtDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function MyCoinsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<CoinsResponse | null>(null);
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [typeFilter, setTypeFilter] = useState("");
  const [directionFilter, setDirectionFilter] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (typeFilter) params.set("type", typeFilter);
    if (directionFilter) params.set("direction", directionFilter);
    apiRequest<CoinsResponse>(`/me/coins?${params.toString()}`)
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load your coin wallet."));
  }, [user, page, typeFilter, directionFilter]);

  useEffect(() => {
    if (!user) return;
    apiRequest<HistoryResponse>("/me/rewards/history").then(setHistory).catch(() => {});
  }, [user]);

  return (
    <AccountShell title="My Coins">
      {error && <ErrorState title="Wallet unavailable" description={error} />}
      {!error && !data && <LoadingState label="Loading your coin ledger…" />}

      {data && (
        <div className="account-stack">
          {data.config.isFixtureDefault && (
            <Notification>
              Estimated value uses the current configurable development rate (1 coin = {formatMoney(data.config.coinValueMinor, "INR")}). Timestamps shown in IST.
            </Notification>
          )}

          <div className="wallet-stats-grid">
            <Card className="account-panel">
              <p className="eyebrow">Available balance</p>
              <h2>{data.wallet.balance}</h2>
              <p>Est. {formatMoney(data.wallet.estimatedValueMinor, "INR")} at checkout</p>
            </Card>
            <Card className="account-panel">
              <p className="eyebrow">Total earned</p>
              <h2>{data.wallet.totalEarned}</h2>
              <p>Lifetime credited coins</p>
            </Card>
            <Card className="account-panel">
              <p className="eyebrow">Total redeemed</p>
              <h2>{data.wallet.totalRedeemed}</h2>
              <p>Net applied to orders</p>
            </Card>
            <Card className="account-panel">
              <p className="eyebrow">Expired coins</p>
              <h2>{data.wallet.totalExpired}</h2>
              <p>Expiry window: {data.config.coinExpiryDays} days</p>
            </Card>
          </div>

          <div className="photo-actions">
            <Button asChild><Link to="/rewards/games">Play & Earn</Link></Button>
            <Button asChild variant="outline"><Link to="/rewards/watch">Watch & Earn</Link></Button>
            <Button asChild variant="outline"><Link to="/checkout">Redeem at checkout</Link></Button>
          </div>

          <section className="rewards-section" aria-labelledby="coin-ledger-title">
            <SectionHeading id="coin-ledger-title" label="Immutable transaction ledger" title="Coin history" />
            <div className="rewards-filter-bar">
              <FormField id="coin-type-filter" label="Source / type">
                <select
                  id="coin-type-filter"
                  className="ui-input"
                  value={typeFilter}
                  onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                >
                  {TX_TYPE_OPTIONS.map((t) => (
                    <option key={t || "ALL"} value={t}>{t ? t.replace(/_/g, " ") : "All types"}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="coin-dir-filter" label="Direction">
                <select
                  id="coin-dir-filter"
                  className="ui-input"
                  value={directionFilter}
                  onChange={(e) => { setDirectionFilter(e.target.value); setPage(1); }}
                >
                  <option value="">Credits & debits</option>
                  <option value="CREDIT">Credits only</option>
                  <option value="DEBIT">Debits only</option>
                </select>
              </FormField>
            </div>

            {data.transactions.length === 0 ? (
              <EmptyState title="No matching transactions" description="Adjust filters or earn coins through games, Watch & Earn, reviews, or verified orders." />
            ) : (
              <>
                <div className="table-scroll" tabIndex={0} role="region" aria-label="Coin transaction history">
                  <table className="audit-table">
                    <thead>
                      <tr>
                        <th>Date & time (IST)</th>
                        <th>Source</th>
                        <th>Type</th>
                        <th>Change</th>
                        <th>Balance after</th>
                        <th>Expiry</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td>{fmtDate(tx.createdAt)}</td>
                          <td>{tx.source}</td>
                          <td>{tx.type.replace(/_/g, " ")}</td>
                          <td className={tx.direction === "CREDIT" ? "coin-credit" : "coin-debit"}>
                            {tx.direction === "CREDIT" ? "+" : "−"}{tx.amount}
                          </td>
                          <td>{tx.balanceAfter}</td>
                          <td>{tx.expiresAt ? new Date(tx.expiresAt).toLocaleDateString("en-IN") : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {data.pagination && data.pagination.pages > 1 && (
                  <div className="rewards-pagination">
                    <span>Page {data.pagination.page} of {data.pagination.pages} ({data.pagination.total} records)</span>
                    <div className="photo-actions">
                      <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                      <Button type="button" variant="outline" disabled={page >= data.pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {history && (history.gameSessions.length > 0 || history.videoSessions.length > 0) && (
            <section className="rewards-section" aria-labelledby="activity-history-title">
              <SectionHeading id="activity-history-title" title="Recent activity" />
              <div className="rewards-rules-grid">
                {history.gameSessions.length > 0 && (
                  <Card className="account-panel">
                    <h3>Game sessions</h3>
                    <ul className="compact-history-list">
                      {history.gameSessions.slice(0, 8).map((g) => (
                        <li key={g.id}>
                          <span>{g.gameType.replace(/_/g, " ")} · {g.status}</span>
                          <strong>{g.rewardCoins > 0 ? `+${g.rewardCoins}` : "0"}</strong>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
                {history.videoSessions.length > 0 && (
                  <Card className="account-panel">
                    <h3>Video sessions</h3>
                    <ul className="compact-history-list">
                      {history.videoSessions.slice(0, 8).map((v) => (
                        <li key={v.id}>
                          <span>{v.campaign.title} · {v.status}</span>
                          <strong>{v.status === "REWARDED" ? `+${v.campaign.rewardCoins}` : `${v.watchedSeconds}s`}</strong>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </AccountShell>
  );
}
