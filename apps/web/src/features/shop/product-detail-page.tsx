import { DesignView } from "./design-view";
import { adjustments } from "./artwork";
import { ReviewForm } from "@/features/community/review-form";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Heart, Minus, Plus, Sparkles, ZoomIn } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { addGuestCartItem } from "@/features/commerce/api";
import { formatMoney, stockLabel, type ProductDetailDto, type WishlistRow } from "./api";
import { ProductAssetImage, ProductCard } from "./components";

export function ProductDetailPage() {
  const { productSlug = "" } = useParams();
  const navigate = useNavigate();
  const { user, csrfToken } = useAuth();
  const [product, setProduct] = useState<ProductDetailDto | null>(null);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [notice, setNotice] = useState("");
  const [showModel,setShowModel]=useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setProduct(null);
    setError("");
    setNotice("");
    setActiveImage(0);
    setQuantity(1);
    apiRequest<ProductDetailDto>("/products/" + encodeURIComponent(productSlug))
      .then((res) => {
        setProduct(res);
        setSelectedVariantId(res.variants[0]?.id ?? "");
        document.title = (res.seoTitle || res.name) + " | THE MEMENTO";
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc) metaDesc.setAttribute("content", res.seoDescription || res.subtitle);
        let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
        if (!canonical) {
          canonical = document.createElement("link");
          canonical.rel = "canonical";
          document.head.appendChild(canonical);
        }
        canonical.href = `${window.location.origin}/shop/products/${encodeURIComponent(res.slug)}`;
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Product unavailable."));
    return () => {
      document.querySelector('link[rel="canonical"]')?.remove();
    };
  }, [productSlug]);

  useEffect(() => {
    if (!product || !user) {
      setWishlisted(false);
      return;
    }
    apiRequest("/me/recently-viewed", { method: "POST", csrfToken, body: { productId: product.id } }).catch(() => {});
    apiRequest<{ items: WishlistRow[] }>("/me/wishlist")
      .then((res) => setWishlisted(res.items.some((item) => item.product.id === product.id)))
      .catch(() => {});
  }, [product, user, csrfToken]);

  const variant = useMemo(
    () => product?.variants.find((v) => v.id === selectedVariantId) ?? product?.variants[0] ?? null,
    [product, selectedVariantId],
  );

  const sizes = useMemo(() => [...new Set(product?.variants.map((v) => v.size) ?? [])], [product]);
  const colours = useMemo(
    () => [...new Map((product?.variants ?? []).map((v) => [v.colour, { name: v.colour, hex: v.colourHex }])).values()],
    [product],
  );
  const materials = useMemo(() => [...new Set(product?.variants.map((v) => v.material) ?? [])], [product]);

  function selectOption(field: "size" | "colour" | "material", value: string) {
    if (!product || !variant) return;
    const exact = product.variants.find(
      (v) =>
        (field === "size" ? v.size === value : v.size === variant.size) &&
        (field === "colour" ? v.colour === value : v.colour === variant.colour) &&
        (field === "material" ? v.material === value : v.material === variant.material),
    );
    const fallback = product.variants.find((v) => v[field] === value);
    const target = exact ?? fallback;
    if (target) {
      setSelectedVariantId(target.id);
      setQuantity(1);
    }
  }

  async function toggleWishlist() {
    if (!product) return;
    if (!user) {
      setNotice("Sign in to save items to your wishlist.");
      return;
    }
    try {
      if (wishlisted) {
        await apiRequest(`/me/wishlist/${product.id}`, { method: "DELETE", csrfToken });
        setWishlisted(false);
        setNotice("Removed from your wishlist.");
      } else {
        await apiRequest(`/me/wishlist/${product.id}`, { method: "PUT", csrfToken });
        setWishlisted(true);
        setNotice("Saved to your wishlist.");
      }
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not update wishlist.");
    }
  }

  async function addToCart(buyNow = false) {
    if (!product || !variant) return;
    setNotice("");
    setAdding(true);
    try {
      if (!user) {
        addGuestCartItem({
          variantId: variant.id,
          quantity,
          productSlug: product.slug,
          productName: product.name,
          variantLabel: variant.label,
        });
        if (buyNow) {
          navigate("/cart");
        } else {
          setNotice("Added to your guest bag. Sign in at checkout to verify final prices and stock.");
        }
        return;
      }
      await apiRequest("/cart/items", {
        method: "POST",
        csrfToken,
        body: { variantId: variant.id, quantity },
      });
      if (buyNow) {
        navigate("/checkout");
      } else {
        setNotice(`Added ${quantity} × ${variant.label} to your shopping bag.`);
      }
    } catch (err) {
      setNotice(err instanceof ClientApiError ? err.message : "Could not add item to bag.");
    } finally {
      setAdding(false);
    }
  }

  if (error) {
    return (
      <div className="shell shop-page">
        <Breadcrumbs current="Product unavailable" />
        <ErrorState
          title="Product unavailable"
          description={error}
          action={<Button asChild variant="outline"><Link to="/shop">Back to shop</Link></Button>}
        />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="shell shop-page">
        <LoadingState label="Loading product…" />
      </div>
    );
  }

  const currentImage = product.images[activeImage] ?? product.images[0];
  const maxQty = Math.max(1, Math.min(10, variant?.available ?? 0));

  return (
    <div className="shell shop-page">
      <Breadcrumbs current={product.name} />
      <section className="product-detail-layout">
        <div className="product-gallery">
          {product.customisable && variant && <button className="model-toggle" type="button" aria-pressed={showModel} onClick={()=>setShowModel(!showModel)}>
            {showModel ? "Back to product photos" : "Explore in 360°"}
          </button>}
          {showModel && variant ? <DesignView product={product} variant={variant} photo={null} design={{
            edits:{...adjustments,upscale:false,width:variant.printWidthPx||1200,height:variant.printHeightPx||1500},
            rotation:0,zoom:1,x:0,y:0,customText:"",textColour:"#171717",fontFamily:"Playfair Display"
          }}/> : <Dialog open={zoomed} onOpenChange={setZoomed}>
            <DialogTrigger asChild>
              <button type="button" className="product-main-image" aria-label="Zoom product image">
                {currentImage && (
                  <ProductAssetImage
                    asset={currentImage.asset}
                    alt={currentImage.alt}
                    eager
                    sizes="(max-width: 860px) 94vw, 52vw"
                  />
                )}
                <span className="zoom-hint"><ZoomIn size={16} aria-hidden="true" /> Zoom</span>
              </button>
            </DialogTrigger>
            <DialogPanel title={product.name} description="High-resolution preview" className="photo-lightbox">
              <div className="photo-lightbox-image">
                {currentImage && (
                  <ProductAssetImage asset={currentImage.asset} alt={currentImage.alt} eager sizes="92vw" />
                )}
              </div>
            </DialogPanel>
          </Dialog>}

          {!showModel && product.images.length > 1 && (
            <div className="product-thumbs" role="group" aria-label="Product images">
              {product.images.map((img, index) => (
                <button
                  key={img.id ?? index}
                  type="button"
                  className={index === activeImage ? "thumb-active" : undefined}
                  aria-label={`View image ${index + 1}`}
                  aria-pressed={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  <ProductAssetImage asset={img.asset} alt={img.alt} sizes="96px" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-info">
          <p className="eyebrow">
            <Link to={`/shop/category/${product.category.slug}`}>{product.category.name}</Link>
            {product.fixture ? " · Sample product" : ""}
          </p>
          <h1>{product.name}</h1>
          <p className="product-subtitle">{product.subtitle}</p>

          {variant && (
            <div className="product-price-block">
              <p className="product-price">
                {product.fixture ? "Example " : ""}
                {formatMoney(variant.effectivePriceMinor, variant.currency)}
              </p>
              {variant.discountedPriceMinor !== null && (
                <del>{formatMoney(variant.priceMinor, variant.currency)}</del>
              )}
              <p className={`stock-note stock-${variant.stockState}`}>
                {stockLabel(variant.stockState, variant.available)}
              </p>
              <p className="sku-note">SKU: {variant.sku}</p>
            </div>
          )}

          <p className="product-description">{product.description}</p>

          {sizes.length > 1 && (
            <fieldset className="variant-group">
              <legend>Size: <strong>{variant?.size}</strong></legend>
              <div className="variant-pills">
                {sizes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={variant?.size === item}
                    onClick={() => selectOption("size", item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {colours.length > 1 && (
            <fieldset className="variant-group">
              <legend>Colour: <strong>{variant?.colour}</strong></legend>
              <div className="variant-pills">
                {colours.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={variant?.colour === item.name}
                    onClick={() => selectOption("colour", item.name)}
                  >
                    <span className="colour-dot" style={{ backgroundColor: item.hex }} aria-hidden="true" />
                    {item.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {materials.length > 1 && (
            <fieldset className="variant-group">
              <legend>Material: <strong>{variant?.material}</strong></legend>
              <div className="variant-pills">
                {materials.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={variant?.material === item}
                    onClick={() => selectOption("material", item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div className="quantity-row">
            <span className="quantity-label">Quantity</span>
            <div className="quantity-controls" role="group" aria-label="Quantity">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Minus size={16} />
              </Button>
              <span aria-live="polite">{quantity}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Increase quantity"
                disabled={!variant || variant.available <= 0 || quantity >= maxQty}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              >
                <Plus size={16} />
              </Button>
            </div>
          </div>

          <div className="product-actions">
            {product.customisable && variant && (
              <Button asChild>
                <Link to={`/shop/products/${product.slug}/customise?variant=${encodeURIComponent(variant.id)}`}>
                  <Sparkles size={16} aria-hidden="true" /> Personalise this keepsake <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button
              type="button"
              variant={product.customisable ? "outline" : "solid"}
              disabled={adding || !variant || variant.stockState === "out_of_stock"}
              onClick={() => addToCart(false)}
            >
              {adding ? "Adding…" : "Add to Cart"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={adding || !variant || variant.stockState === "out_of_stock"}
              onClick={() => addToCart(true)}
            >
              Buy Now
            </Button>
            <Button type="button" variant="outline" onClick={toggleWishlist} aria-pressed={wishlisted}>
              <Heart size={16} fill={wishlisted ? "currentColor" : "none"} aria-hidden="true" />
              {wishlisted ? "Saved" : "Wishlist"}
            </Button>
          </div>

          {notice && <Notification>{notice} {!user && notice.includes("Sign in") && <Link className="text-link" to="/login">Sign in</Link>}</Notification>}
          {variant?.printWidthPx && variant?.printHeightPx && (
            <p className="sample-note">
              Recommended print resolution for {variant.size}: {variant.printWidthPx}×{variant.printHeightPx} px minimum.
            </p>
          )}
        </div>
      </section>

      <section className="photo-section" aria-labelledby="product-reviews-title">
        <SectionHeading id="product-reviews-title" title="Customer reviews" />
        <ReviewForm key={product.id} kind="product" target={product.id} />
        {product.reviews.length > 0 ? (
          <div className="photo-panel-grid">
            {product.reviews.map((review) => (
              <figure key={review.id} className="photo-panel">
                <p>{review.rating} out of 5</p>
                <h3>{review.title}</h3>
                <blockquote>{review.quote}</blockquote>
                <figcaption>{review.attribution}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <EmptyState title="No approved reviews yet" description="Only approved customer reviews appear here." />
        )}
      </section>

      {product.related.length > 0 && (
        <section className="photo-section" aria-labelledby="related-title">
          <SectionHeading id="related-title" label="In the same collection" title="Related keepsakes" />
          <div className="shop-grid">
            {product.related.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}

      {product.recommended.length > 0 && (
        <section className="photo-section" aria-labelledby="recommended-title">
          <SectionHeading id="recommended-title" label="Picked for you" title="You may also like" />
          <div className="shop-grid">
            {product.recommended.map((item) => <ProductCard key={item.id} product={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
