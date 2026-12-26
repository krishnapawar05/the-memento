import { useEffect, useState } from "react";
import { ArrowRight, Coins, Gamepad2, Play, ShoppingBag } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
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

export function RewardsOverviewPage() {
  const [data, setData] = useState<RewardOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Rewards | THE MEMENTO";
    apiRequest<RewardOverview>("/rewards/overview")
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load rewards."));
  }, []);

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
            <SectionHeading id="earn-rules-title" label="Configured programme rules" title="Ways to earn & redeem" />
            <div className="rewards-rules-grid">
              <Card className="account-panel">
                <p className="eyebrow">Exchange rate</p>
                <h3>1 coin = {formatMoney(data.config.coinValueMinor, "INR")}</h3>
                <p>Configurable in restricted Super Admin settings. Credits expire after {data.config.coinExpiryDays} days.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Verified purchases</p>
                <h3>{(data.config.purchaseEarnRateBps / 100).toFixed(1)}% back</h3>
                <p>Issued automatically after server-side payment verification, never from client callbacks.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Approved reviews</p>
                <h3>{data.config.reviewEarnCoins} coins</h3>
                <p>Awarded once a signed-in customer’s feedback or product review is approved by moderation.</p>
              </Card>
              <Card className="account-panel">
                <p className="eyebrow">Referrals</p>
                <h3>{data.config.referralEnabled ? `${data.config.referralEarnCoins} coins` : "Currently paused"}</h3>
                <p>{data.config.referralEnabled ? "Earn rewards when invited friends complete a verified order." : "Referral rewards are configurable and disabled until launched."}</p>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
