import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Tag } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { AssetImage } from "@/features/photography/components";
import { formatMoney } from "@/features/shop/api";

type OfferDto = {
  id: string;
  title: string;
  description: string;
  kind: string;
  type: "PERCENTAGE" | "FLAT";
  value: number;
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
  firstOrderOnly: boolean;
  allowCoinStacking: boolean;
  isFlashSale: boolean;
  bannerHeadline: string | null;
  startsAt: string;
  endsAt: string;
  live: boolean;
  usageRemaining: number | null;
  couponCodes: string[];
  fixture: boolean;
};

type HighlightProduct = {
  id: string;
  slug: string;
  name: string;
  category: { slug: string; name: string };
  priceMinor: number;
  currency: string;
  image: { stem: string; alt: string; width: number; height: number; variantWidths: number[] } | null;
  fixture: boolean;
};

type HighlightsResponse = {
  featured: HighlightProduct[];
  newArrivals: HighlightProduct[];
  trending: HighlightProduct[];
  bestSellers: HighlightProduct[];
  recommended: HighlightProduct[];
};

function formatCountdown(targetIso: string, serverOffsetMs: number) {
  const remainingMs = new Date(targetIso).getTime() - (Date.now() + serverOffsetMs);
  if (remainingMs <= 0) return "Ended";
  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function ProductHighlightGrid({ items }: { items: HighlightProduct[] }) {
  return (
    <div className="highlights-grid">
      {items.map((item) => (
        <Card key={item.id} className="highlight-card">
          <Link to={`/shop/products/${item.slug}`} className="card-link">
            <div className="media-tile highlight-image">
              {item.image && <AssetImage asset={item.image} sizes="(max-width: 767px) 47vw, 24vw" />}
            </div>
            <p className="eyebrow">{item.category.name}</p>
            <h3>{item.name}</h3>
            <p>{formatMoney(item.priceMinor, item.currency)}</p>
          </Link>
        </Card>
      ))}
    </div>
  );
}

export function OffersPage() {
  const [offers, setOffers] = useState<OfferDto[] | null>(null);
  const [highlights, setHighlights] = useState<HighlightsResponse | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [, setTick] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Offers & Campaigns | THE MEMENTO";
    Promise.all([
      apiRequest<{ serverTime: string; items: OfferDto[] }>("/offers"),
      apiRequest<HighlightsResponse>("/marketing/highlights"),
    ])
      .then(([off, hi]) => {
        setServerOffsetMs(new Date(off.serverTime).getTime() - Date.now());
        setOffers(off.items);
        setHighlights(hi);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load offers."));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setCopiedCode(null);
    }
  }

  const flashSales = offers?.filter((o) => o.isFlashSale && o.live) ?? [];
  const otherOffers = offers?.filter((o) => !(o.isFlashSale && o.live)) ?? [];

  return (
    <div className="shell marketing-page">
      <Breadcrumbs current="Offers" />
      <header className="photo-intro">
        <p className="eyebrow">Promotions & campaigns</p>
        <h1>Studio offers.</h1>
        <p className="photo-description">
          Server-verified discounts, seasonal collections and valid coupon codes. Countdown timers reflect authoritative backend expiry timestamps.
        </p>
      </header>

      {error && <ErrorState title="Offers unavailable" description={error} />}
      {!error && !offers && <LoadingState label="Loading offers and campaigns…" />}

      {offers && (
        <>
          {offers.some((o) => o.fixture) && (
            <Notification>Sample development campaigns are shown for verification until approved B2World promotions are published.</Notification>
          )}

          {flashSales.length > 0 && (
            <section className="flash-banner" aria-labelledby="flash-sales-title">
              <p className="eyebrow">Limited-time flash sale</p>
              <h2 id="flash-sales-title">{flashSales[0]!.bannerHeadline || flashSales[0]!.title}</h2>
              <div className="flash-grid">
                {flashSales.map((offer) => (
                  <article key={offer.id} className="flash-card">
                    <p className="countdown-label">Ends in {formatCountdown(offer.endsAt, serverOffsetMs)}</p>
                    <h3>{offer.title}</h3>
                    <p>{offer.description}</p>
                    <p className="offer-value">
                      {offer.type === "PERCENTAGE" ? `${offer.value}% off` : `${formatMoney(offer.value, "INR")} off`}
                      {offer.maxDiscountMinor ? ` (up to ${formatMoney(offer.maxDiscountMinor, "INR")})` : ""}
                    </p>
                    {offer.couponCodes.map((code) => (
                      <Button key={code} type="button" variant="light" onClick={() => copyCode(code)}>
                        {copiedCode === code ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                        {copiedCode === code ? `Copied ${code}` : `Code: ${code}`}
                      </Button>
                    ))}
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="marketing-section" aria-labelledby="active-offers-title">
            <SectionHeading id="active-offers-title" label="Valid promotions" title="Active & upcoming offers" />
            {otherOffers.length === 0 && flashSales.length === 0 ? (
              <EmptyState
                title="No active promotions right now"
                description="Approved seasonal offers and coupon codes will appear here once scheduled."
                action={<Button asChild variant="outline"><Link to="/shop">Browse the shop</Link></Button>}
              />
            ) : otherOffers.length > 0 ? (
              <div className="offers-card-grid">
                {otherOffers.map((offer) => (
                  <Card key={offer.id} className="account-panel">
                    <p className="eyebrow">
                      <Tag size={13} aria-hidden="true" /> {offer.kind.replace(/_/g, " ")} ·{" "}
                      {offer.live
                        ? `Ends in ${formatCountdown(offer.endsAt, serverOffsetMs)}`
                        : `Starts in ${formatCountdown(offer.startsAt, serverOffsetMs)}`}
                    </p>
                    <h3>{offer.title}</h3>
                    <p>{offer.description}</p>
                    <p className="offer-value-dark">
                      {offer.type === "PERCENTAGE" ? `${offer.value}% off` : `${formatMoney(offer.value, "INR")} off`}
                      {offer.minSubtotalMinor > 0 ? ` · Min ${formatMoney(offer.minSubtotalMinor, "INR")}` : ""}
                    </p>
                    <p className="sample-note">
                      {offer.allowCoinStacking ? "Combines with reward coins." : "Cannot be combined with reward coins."}
                      {offer.firstOrderOnly ? " First order only." : ""}
                      {offer.usageRemaining !== null ? ` ${offer.usageRemaining} redemptions left.` : ""}
                    </p>
                    <div className="photo-actions">
                      {offer.couponCodes.map((code) => (
                        <Button key={code} type="button" variant="outline" onClick={() => copyCode(code)}>
                          {copiedCode === code ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                          {copiedCode === code ? `Copied ${code}` : code}
                        </Button>
                      ))}
                      <Button asChild variant="outline"><Link to="/shop">Shop eligible items <ArrowRight size={15} aria-hidden="true" /></Link></Button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : null}
          </section>
        </>
      )}

      {highlights && (
        <>
          {highlights.featured.length > 0 && (
            <section className="marketing-section" aria-labelledby="featured-coll-title">
              <SectionHeading id="featured-coll-title" label="Curated by the studio" title="Featured collections" />
              <ProductHighlightGrid items={highlights.featured.slice(0, 4)} />
            </section>
          )}

          {highlights.trending.length > 0 && (
            <section className="marketing-section" aria-labelledby="trending-title">
              <SectionHeading id="trending-title" label="Based on verified orders" title="Trending & best sellers" />
              <ProductHighlightGrid items={highlights.trending.slice(0, 4)} />
            </section>
          )}

          {highlights.newArrivals.length > 0 && (
            <section className="marketing-section" aria-labelledby="new-arrivals-title">
              <SectionHeading id="new-arrivals-title" label="Recently added" title="New arrivals" />
              <ProductHighlightGrid items={highlights.newArrivals.slice(0, 4)} />
            </section>
          )}

          {highlights.recommended.length > 0 && (
            <section className="marketing-section" aria-labelledby="recommended-title">
              <SectionHeading id="recommended-title" label="Based on your recently viewed" title="Recommended for you" />
              <ProductHighlightGrid items={highlights.recommended.slice(0, 4)} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
