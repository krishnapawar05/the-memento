import { useEffect, useState } from "react";
import { ArrowRight, Coins, Gamepad2, Gift, MessageSquare, Play, ShoppingBag, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";

type RewardOverview = {
  config: {
    coinValueMinor: number;
    minRedeemCoins: number;
    maxCoinsPerOrder: number;
    maxOrderDiscountBps: number;
    purchaseEarnRateBps: number;
    reviewEarnCoins: number;
    referralEarnCoins: number;
    referralEnabled: boolean;
    coinExpiryDays: number;
    dailyVideoLimit: number;
    dailyGameLimit: number;
    isFixtureDefault: boolean;
  };
  videos: Array<{ id: string }>;
  games: Array<{ gameType: string; title: string; active: boolean }>;
};

type WalletSnapshot = {
  wallet: {
    balance: number;
    totalEarned: number;
    totalRedeemed: number;
    totalExpired: number;
    estimatedValueMinor: number;
  };
};

type RewardStatus = {
  videosUsedToday: number;
  dailyVideoLimit: number;
  videosRemainingToday: number;
  gamesUsedToday: number;
  dailyGameLimit: number;
  gamesRemainingToday: number;
  checkin: { streak: number; checkedInToday: boolean };
};

export function RewardsOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<RewardOverview | null>(null);
  const [wallet, setWallet] = useState<WalletSnapshot["wallet"] | null>(null);
  const [status, setStatus] = useState<RewardStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Rewards | THE MEMENTO";
    apiRequest<RewardOverview>("/rewards/overview")
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load rewards."));
  }, []);

  useEffect(() => {
    if (!user) {
      setWallet(null);
      setStatus(null);
      return;
    }
    Promise.all([
      apiRequest<WalletSnapshot>("/me/coins"),
      apiRequest<RewardStatus>("/me/rewards/status"),
    ])
      .then(([coins, st]) => {
        setWallet(coins.wallet);
        setStatus(st);
      })
      .catch(() => {});
  }, [user]);

  return (
    <div className="shell rewards-page">
      <Breadcrumbs current="Rewards" />
      <header className="photo-intro">
        <p className="eyebrow">THE MEMENTO loyalty</p>
        <h1>Reward coins, thoughtfully earned.</h1>
        <p className="photo-description">
          Collect platform coins from verified purchases, approved reviews, short studio videos and daily free-to-play games, then redeem them securely at checkout.
        </p>
      </header>

      {error && <ErrorState title="Rewards unavailable" description={error} />}
      {!error && !data && <LoadingState label="Loading reward centre…" />}

      {data && (
        <>
          {data.config.isFixtureDefault && (
            <Notification>
              Coin conversion rate, daily limits and expiry windows shown below are configurable development defaults awaiting final B2World sign-off.
            </Notification>
          )}

          {wallet && (
            <div className="wallet-stats-grid" aria-label="Your coin wallet summary">
              <Card className="account-panel">
                <p className="eyebrow">Available balance</p>
                <h2>{wallet.balance}</h2>
                <p>Est. {formatMoney(wallet.estimatedValueMinor, "INR")} at checkout</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Total earned</p>
                <h2>{wallet.totalEarned}</h2>
                <p>Lifetime credited coins</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Total redeemed</p>
                <h2>{wallet.totalRedeemed}</h2>
                <p>Applied toward orders</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Expired coins</p>
                <h2>{wallet.totalExpired}</h2>
                <p>Window: {data.config.coinExpiryDays} days</p>
              </Card>
            </div>
          )}

          {status && (
            <div className="rewards-status-strip">
              <span><strong>Watch & Earn today:</strong> {status.videosUsedToday} / {status.dailyVideoLimit} used ({status.videosRemainingToday} left)</span>
              <span><strong>Play & Earn today:</strong> {status.gamesUsedToday} / {status.dailyGameLimit} used ({status.gamesRemainingToday} left)</span>
              <span><strong>Daily check-in:</strong> {status.checkin.checkedInToday ? "Completed today" : "Ready to claim"} · {status.checkin.streak}-day streak</span>
            </div>
          )}

          <div className="rewards-hub-grid">
            <Card className="account-panel">
              <Coins size={24} aria-hidden="true" />
              <h2>My Coins</h2>
              <p>Inspect your live wallet balance, earned/redeemed totals, expired coins and full ledger history.</p>
              <Button asChild><Link to="/account/coins">Open wallet <ArrowRight size={16} aria-hidden="true" /></Link></Button>
            </Card>

            <Card className="account-panel">
              <Play size={24} aria-hidden="true" />
              <h2>Watch & Earn</h2>
              <p>Watch studio campaigns with server-verified completion to earn up to {data.config.dailyVideoLimit} rewards per day.</p>
              <Button asChild variant="outline"><Link to="/rewards/watch">Browse videos ({data.videos.length})</Link></Button>
            </Card>

            <Card className="account-panel">
              <Gamepad2 size={24} aria-hidden="true" />
              <h2>Play & Earn</h2>
              <p>Five free-to-play games including Spin the Wheel, Scratch Card, Daily Check-in, Memory Matching and Quiz Challenge.</p>
              <Button asChild variant="outline">
                <Link to="/rewards/games">Open games ({data.games.filter((g) => g.active).length} active)</Link>
              </Button>
            </Card>

            <Card className="account-panel">
              <ShoppingBag size={24} aria-hidden="true" />
              <h2>Redeem at checkout</h2>
              <p>
                Apply from {data.config.minRedeemCoins} up to {data.config.maxCoinsPerOrder} coins per order
                (capped at {Math.round(data.config.maxOrderDiscountBps / 100)}% of order value).
              </p>
              <Button asChild variant="outline"><Link to="/checkout">Go to checkout</Link></Button>
            </Card>
          </div>

          <section className="rewards-section" aria-labelledby="earn-rules-title">
            <SectionHeading id="earn-rules-title" label="Configured programme rules" title="All seven ways to earn" />
            <div className="rewards-rules-grid">
              <Card className="account-panel">
                <p className="eyebrow">01 · Watch & Earn</p>
                <h3>Up to {data.config.dailyVideoLimit} videos / day</h3>
                <p>Credited only after server-verified playback duration completes.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">02 · Play & Earn</p>
                <h3>Up to {data.config.dailyGameLimit} games / day</h3>
                <p>Spin, scratch, daily check-in, memory match and quiz — all validated server-side.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">03 · Eligible purchases</p>
                <h3>{(data.config.purchaseEarnRateBps / 100).toFixed(1)}% back</h3>
                <p>Issued automatically after verified payment settlement; reversed on cancellation or full refund.</p>
              </Card>
              <Card className="account-panel">
                <MessageSquare size={18} aria-hidden="true" />
                <p className="eyebrow">04 · Approved reviews</p>
                <h3>{data.config.reviewEarnCoins} coins</h3>
                <p>Awarded once when a signed-in customer’s review or feedback is approved by moderation.</p>
              </Card>
              <Card className="account-panel">
                <Gift size={18} aria-hidden="true" />
                <p className="eyebrow">05 · Promotional campaigns</p>
                <h3>Seasonal drops</h3>
                <p>Time-bound loyalty credits configured by B2World with strict eligibility caps.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">06 · Admin-issued rewards</p>
                <h3>Audited adjustments</h3>
                <p>Manual credits/debits recorded with mandatory reason in both the ledger and audit log.</p>
              </Card>
              <Card className="account-panel">
                <Users size={18} aria-hidden="true" />
                <p className="eyebrow">07 · Referrals</p>
                <h3>{data.config.referralEnabled ? `${data.config.referralEarnCoins} coins` : "Currently paused"}</h3>
                <p>{data.config.referralEnabled ? "Earn rewards when invited friends complete a verified paid order." : "Configurable referral rewards are paused until launched."}</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Exchange rate</p>
                <h3>1 coin = {formatMoney(data.config.coinValueMinor, "INR")}</h3>
                <p>Coins are non-withdrawable platform discounts expiring after {data.config.coinExpiryDays} days (FEFO).</p>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
