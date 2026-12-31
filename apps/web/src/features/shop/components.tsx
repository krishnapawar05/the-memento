import { portraitAssets } from "./portrait-assets";
import { ArrowUpRight, Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/shared/presentation";
import { formatMoney, stockLabel, type MediaAssetDto, type ProductCardDto } from "./api";

export function ProductAssetImage({
  asset,
  alt,
  eager = false,
  sizes = "(max-width: 640px) 48vw, (max-width: 1100px) 32vw, 24vw",
}: {
  asset: MediaAssetDto;
  alt?: string;
  eager?: boolean;
  sizes?: string;
}) {
  const base = "/images/" + asset.stem + "-";
  const fallbackWidth = asset.variantWidths.at(-1) ?? asset.width;
  return (
    <img
      src={base + fallbackWidth + ".webp"}
      srcSet={asset.variantWidths.map((w) => `${base}${w}.webp ${w}w`).join(", ")}
      sizes={sizes}
      width={asset.width}
      height={asset.height}
      alt={alt ?? asset.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
    />
  );
}

// Portrait shoots are separate from the original detail and print artwork.

export function ListingImage({ product }: { product: Pick<ProductCardDto, "fixture" | "image" | "name"> }) {
  if (!product.image) return null;
  const {asset, alt} = product.image;
  const prefix = "/images/portraits/" + asset.stem + "-";
  if (!product.fixture || !portraitAssets.has(asset.stem)) {
    return <ProductAssetImage asset={asset} alt={alt || product.name}/>;
  }
  return <img className="portrait-shot" loading="lazy" decoding="async" alt={alt || product.name}
    width={540} height={960} src={prefix+"540.webp"}
    srcSet={[360,540,720].map(w=>prefix+w+".webp "+w+"w").join(", ")}
    sizes="(max-width:659px) 46vw, (max-width:959px) 30vw, (max-width:1439px) 23vw, 18vw"/>;
}

export function ProductCard({
  product,
  wishlisted,
  onToggleWishlist,
  compared,
  onToggleCompare,
}: {
  product: ProductCardDto;
  wishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  compared?: boolean;
  onToggleCompare?: (slug: string) => void;
}) {
  return (
    <Card className="shop-card">
      <div className="shop-card-media">
        <Link to={`/shop/products/${product.slug}`} className="media-tile shop-card-image">
          {product.image && <ListingImage product={product}/>}
        </Link>
        {product.minPriceMinor !== null && product.compareAtPriceMinor && product.compareAtPriceMinor > product.minPriceMinor ? (
          <span className="price-flag">{Math.floor(100*(product.compareAtPriceMinor-product.minPriceMinor)/product.compareAtPriceMinor)}% off</span>
        ) : null}
        {onToggleWishlist && (
          <button
            type="button"
            className="shop-wish-btn"
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            aria-pressed={Boolean(wishlisted)}
            onClick={() => onToggleWishlist(product.id)}
          >
            <Heart size={18} fill={wishlisted ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}
      </div>

      <Link to={`/shop/products/${product.slug}`} className="shop-card-body">
        <p className="eyebrow">{product.category.name}</p>
        <div className="card-meta">
          <h3 className="shop-card-title">{product.name}</h3>
          <ArrowUpRight size={17} aria-hidden="true" />
        </div>
        <p className="shop-card-sub">{product.subtitle}</p>
        <div className="shop-card-price">
          <span>
            {product.fixture ? "Example " : ""}
            {formatMoney(product.minPriceMinor, product.currency)}
          </span>
          {product.compareAtPriceMinor !== null && product.minPriceMinor !== null && product.compareAtPriceMinor > product.minPriceMinor && (
            <del>{formatMoney(product.compareAtPriceMinor, product.currency)}</del>
          )}
        </div>
        <p className={`stock-note stock-${product.stockState}`}>
          {stockLabel(product.stockState)}
          {product.customisable ? " · Customisable" : ""}
        </p>
      </Link>

      <div className="quick-actions">
        <Link className="size-choice" to={"/shop/products/"+product.slug} aria-label={(product.variantSummary.sizes[0] || "Info")+" · See sizes for "+product.name}>{product.variantSummary.sizes[0] || "Info"}</Link>
        <Link className="buy" to={"/shop/products/"+product.slug+(product.customisable && product.stockState !== "out_of_stock" ? "/customise" : "")}>
          {product.stockState === "out_of_stock" ? "View details" : product.customisable ? "Customise" : "View options"}
        </Link>
      </div>
      {onToggleCompare && (
        <label className="shop-compare-check">
          <input
            type="checkbox"
            checked={Boolean(compared)}
            onChange={() => onToggleCompare(product.slug)}
          />
          Compare
        </label>
      )}
    </Card>
  );
}
