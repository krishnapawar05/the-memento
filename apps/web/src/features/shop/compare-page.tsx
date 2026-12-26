import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/feedback";
import { Breadcrumbs } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/features/auth/api";
import { formatMoney, stockLabel, type CompareProductDto } from "./api";
import { ProductAssetImage } from "./components";

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const rawSlugs = params.get("slugs") ?? "";
  const [items, setItems] = useState<CompareProductDto[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Compare keepsakes | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (!rawSlugs) {
      setItems([]);
      return;
    }
    apiRequest<{ items: CompareProductDto[] }>("/products/compare?slugs=" + encodeURIComponent(rawSlugs))
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load comparison."));
  }, [rawSlugs]);

  function remove(slug: string) {
    const remaining = rawSlugs
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && s !== slug);
    const next = new URLSearchParams(params);
    if (remaining.length) next.set("slugs", remaining.join(","));
    else next.delete("slugs");
    setParams(next);
  }

  return (
    <div className="shell shop-page">
      <Breadcrumbs current="Compare keepsakes" />
      <header className="photo-intro">
        <p className="eyebrow">Side-by-side comparison</p>
        <h1>Compare pieces.</h1>
        <p className="photo-description">Review sizes, materials, customisation and pricing side by side.</p>
      </header>

      {error ? (
        <ErrorState title="Comparison unavailable" description={error} />
      ) : items === null ? (
        <LoadingState label="Loading comparison…" />
      ) : items.length === 0 ? (
        <EmptyState
          title="No products selected"
          description="Select up to 4 products in the shop to compare them here."
          action={<Button asChild><Link to="/shop">Browse the shop</Link></Button>}
        />
      ) : (
        <div className="table-scroll" role="region" aria-label="Product comparison table" tabIndex={0}>
          <table className="compare-table">
            <thead>
              <tr>
                <th>Attribute</th>
                {items.map((item) => (
                  <th key={item.id}>
                    <div className="compare-head">
                      <Link to={`/shop/products/${item.slug}`} className="media-tile compare-thumb">
                        {item.image && <ProductAssetImage asset={item.image.asset} alt={item.image.alt} />}
                      </Link>
                      <Link to={`/shop/products/${item.slug}`}>{item.name}</Link>
                      <Button variant="outline" type="button" onClick={() => remove(item.slug)}>Remove</Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><th>Category</th>{items.map((i) => <td key={i.id}>{i.category.name}</td>)}</tr>
              <tr><th>Starting price</th>{items.map((i) => <td key={i.id}>{i.fixture ? "Example " : ""}{formatMoney(i.minPriceMinor, i.currency)}</td>)}</tr>
              <tr><th>Availability</th>{items.map((i) => <td key={i.id}>{stockLabel(i.stockState)}</td>)}</tr>
              <tr><th>Customisable</th>{items.map((i) => <td key={i.id}>{i.customisable ? "Yes" : "No"}</td>)}</tr>
              <tr><th>Sizes</th>{items.map((i) => <td key={i.id}>{i.variantSummary.sizes.join(", ")}</td>)}</tr>
              <tr><th>Materials</th>{items.map((i) => <td key={i.id}>{i.variantSummary.materials.join(", ")}</td>)}</tr>
              <tr><th>Colours</th>{items.map((i) => <td key={i.id}>{i.variantSummary.colours.map((c) => c.name).join(", ")}</td>)}</tr>
              <tr><th>SKUs</th>{items.map((i) => <td key={i.id}>{i.skus.join(", ")}</td>)}</tr>
              <tr><th>Description</th>{items.map((i) => <td key={i.id}>{i.description}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
