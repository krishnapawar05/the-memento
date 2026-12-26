import { useEffect, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { ApiError, type Asset, type Category, type Price } from "./api";

export function PhotographyPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => { document.title = title + " | THE MEMENTO"; }, [title]);
  return <div className="shell photography-page"><Breadcrumbs current={title} />{children}</div>;
}

export function PhotoIntro({ label, title, description, fixture }: {
  label?: string;
  title: string;
  description?: string;
  fixture?: boolean;
}) {
  return (
    <header className="photo-intro">
      {label && <p className="eyebrow">{label}</p>}
      <h1>{title}</h1>
      {description && <p className="photo-description">{description}</p>}
      {fixture && <p className="sample-note">Development preview imagery and content</p>}
    </header>
  );
}

export function AssetImage({ asset, eager = false, sizes = "(max-width: 575px) 94vw, 31vw" }: {
  asset: Asset; eager?: boolean; sizes?: string;
}) {
  const base = "/images/" + asset.stem + "-";
  const defaultWidth = asset.variantWidths.at(-1) ?? asset.width;
  return <img src={base + defaultWidth + ".webp"}
    srcSet={asset.variantWidths.map((width) => base + width + ".webp " + width + "w").join(", ")}
    sizes={sizes} width={asset.width} height={asset.height} alt={asset.alt}
    loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />;
}

export function PhotoCard({ title, description, asset, href, context }: {
  title: string; description: string; asset: Asset; href: string; context?: string;
}) {
  return (
    <Card>
      <Link to={href} className="card-link">
        <div className="media-tile service-image"><AssetImage asset={asset} /></div>
        {context && <p className="photo-card-context">{context}</p>}
        <div className="card-meta"><h2 className="photo-card-title">{title}</h2><ArrowUpRight size={19} aria-hidden="true" /></div>
        <p>{description}</p>
      </Link>
    </Card>
  );
}

export function Categories({ categories, selected, onSelect, label }: {
  categories: Category[]; selected: string; onSelect: (value: string) => void; label: string;
}) {
  return (
    <div className="category-nav photo-filters" role="group" aria-label={label}>
      <button type="button" aria-pressed={!selected} onClick={() => onSelect("")}>All photography</button>
      {categories.map((item) => (
        <button key={item.slug} type="button" aria-pressed={item.slug === selected} onClick={() => onSelect(item.slug)}>
          {item.title}
        </button>
      ))}
    </div>
  );
}

export function FetchFeedback({ error, retry }: { error?: Error; retry: () => void }) {
  if (!error) return <LoadingState label="Loading photography…" />;
  if (error instanceof ApiError && error.status === 404) {
    return <EmptyState title="Content unavailable" description={error.message} action={
      <Link className="text-link" to="/photography">Explore photography services</Link>
    } />;
  }
  return <ErrorState title="Content could not load" description={error.message} action={
    <Button type="button" variant="outline" onClick={retry}>Try again</Button>
  } />;
}

export function formatPrice(price: Price) {
  if (price.amountMinor === null || !price.currency) return "Pricing on request";
  const options = new Intl.NumberFormat("en-IN", { style: "currency", currency: price.currency });
  return options.format(price.amountMinor / (10 ** (options.resolvedOptions().maximumFractionDigits ?? 2)));
}
