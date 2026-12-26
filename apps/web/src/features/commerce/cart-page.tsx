import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Minus, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import { ProductAssetImage } from "@/features/shop/components";
import { clearGuestCart, readGuestCart, writeGuestCart, type CartDto, type GuestCartItem } from "./api";

export function CartPage() {
  const { loading, user, csrfToken } = useAuth();
  const [cart, setCart] = useState<CartDto | null>(null);
  const [guestItems, setGuestItems] = useState<GuestCartItem[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "Shopping bag | THE MEMENTO";
  }, []);

  const loadCart = useCallback(async () => {
    if (!user) {
      setGuestItems(readGuestCart());
      return;
    }
    try {
      const pending = readGuestCart();
      setGuestItems(pending);
      const data = await apiRequest<CartDto>("/cart");
      setCart(data);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not load your shopping bag.");
    }
  }, [user]);

  useEffect(() => {
    if (!loading) void loadCart();
  }, [loading, loadCart]);

  async function mergeGuest() {
    setError("");
    try {
      const merged = await apiRequest<CartDto>("/cart/merge", {
        method: "POST",
        csrfToken,
        body: { items: guestItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })) },
      });
      clearGuestCart();
      setGuestItems([]);
      setCart(merged);
      setNotice("Saved guest items merged into your account bag with current backend prices and stock.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not merge guest items.");
    }
  }

  async function updateQty(itemId: string, quantity: number) {
    setError("");
    setNotice("");
    try {
      const updated = await apiRequest<CartDto>(`/cart/items/${itemId}`, {
        method: "PATCH",
        csrfToken,
        body: { quantity },
      });
      setCart(updated);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update quantity.");
    }
  }

  async function removeItem(itemId: string) {
    setError("");
    try {
      const updated = await apiRequest<CartDto>(`/cart/items/${itemId}`, { method: "DELETE", csrfToken });
      setCart(updated);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not remove item.");
    }
  }

  function removeGuest(variantId: string) {
    const next = guestItems.filter((i) => i.variantId !== variantId);
    writeGuestCart(next);
    setGuestItems(next);
  }

  if (loading) return <div className="shell shop-page"><LoadingState label="Loading shopping bag…" /></div>;

  return (
    <div className="shell shop-page">
      <Breadcrumbs current="Shopping bag" />
      <header className="photo-intro">
        <p className="eyebrow">Your bag</p>
        <h1>Shopping bag.</h1>
        <p className="photo-description">Review keepsakes, saved customisations and live stock before checkout.</p>
      </header>

      {error && <ErrorState title="Bag error" description={error} />}
      {notice && <Notification>{notice}</Notification>}

      {!user ? (
        guestItems.length === 0 ? (
          <EmptyState
            title="Your bag is empty"
            description="Add keepsakes from the shop. Sign in to save items permanently and complete checkout."
            action={<Button asChild><Link to="/shop">Explore the shop</Link></Button>}
          />
        ) : (
          <div className="account-stack">
            <Notification>
              You are browsing as a guest. Final pricing, coupons and stock are verified on the server once you sign in.
            </Notification>
            {guestItems.map((item) => (
              <Card key={item.variantId} className="cart-row">
                <div>
                  <p className="eyebrow">Guest item</p>
                  <h2><Link to={`/shop/products/${item.productSlug}`}>{item.productName}</Link></h2>
                  <p>{item.variantLabel} · Qty {item.quantity}</p>
                </div>
                <Button type="button" variant="outline" onClick={() => removeGuest(item.variantId)}>
                  <Trash2 size={16} aria-hidden="true" /> Remove
                </Button>
              </Card>
            ))}
            <div className="photo-actions">
              <Button asChild><Link to="/login">Sign in to checkout <ArrowRight size={16} aria-hidden="true" /></Link></Button>
              <Button asChild variant="outline"><Link to="/shop">Continue shopping</Link></Button>
            </div>
          </div>
        )
      ) : (
        <>
          {guestItems.length > 0 && (
            <Notification>
              You have {guestItems.length} item(s) saved from before signing in.{" "}
              <button type="button" className="text-link" onClick={mergeGuest}>Merge into bag</button>
            </Notification>
          )}
          {!cart ? (
            <LoadingState label="Loading items…" />
          ) : cart.items.length === 0 ? (
            <EmptyState
              title="Your bag is empty"
              description="Discover frames, heirloom albums and personalised gifts."
              action={<Button asChild><Link to="/shop">Explore the shop</Link></Button>}
            />
          ) : (
            <div className="commerce-layout">
              <div className="account-stack">
                {cart.items.map((item) => (
                  <Card key={item.id} className="cart-row">
                    <Link to={`/shop/products/${item.productSlug}`} className="media-tile cart-thumb">
                      {item.image && <ProductAssetImage asset={item.image} sizes="120px" />}
                    </Link>
                    <div className="cart-row-body">
                      <p className="eyebrow">{item.sku}{item.fixture ? " · Sample" : ""}</p>
                      <h2><Link to={`/shop/products/${item.productSlug}`}>{item.productName}</Link></h2>
                      <p className="account-muted">{item.variantLabel}</p>
                      {item.customisation && (
                        <p className="sample-note">
                          Personalised · {item.customisation.customText || "Custom image"} · Print check: {item.customisation.printCheckStatus}
                        </p>
                      )}
                      {!item.stockOk && (
                        <Notification tone="error">Only {item.available} currently available. Adjust quantity before checkout.</Notification>
                      )}
                      <div className="cart-row-controls">
                        <div className="quantity-controls" role="group" aria-label={`Quantity for ${item.productName}`}>
                          <Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => updateQty(item.id, item.quantity - 1)}><Minus size={15} /></Button>
                          <span>{item.quantity}</span>
                          <Button type="button" variant="outline" size="icon" aria-label="Increase quantity" disabled={item.quantity >= item.available} onClick={() => updateQty(item.id, item.quantity + 1)}><Plus size={15} /></Button>
                        </div>
                        <p className="cart-line-price">{formatMoney(item.lineSubtotalMinor, item.currency)}</p>
                        <Button type="button" variant="outline" onClick={() => removeItem(item.id)}>
                          <Trash2 size={15} aria-hidden="true" /> Remove
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <aside className="commerce-summary" aria-label="Bag summary">
                <h2>Order estimate</h2>
                <dl className="summary-lines">
                  <div><dt>Subtotal</dt><dd>{formatMoney(cart.subtotalMinor, cart.currency)}</dd></div>
                  <div><dt>Delivery & tax</dt><dd>Calculated at checkout</dd></div>
                </dl>
                {cart.hasStockIssues && (
                  <Notification tone="error">Resolve stock issues before proceeding to checkout.</Notification>
                )}
                <Button asChild disabled={cart.hasStockIssues}>
                  <Link to="/checkout">Proceed to checkout <ArrowRight size={16} aria-hidden="true" /></Link>
                </Button>
                <Link className="text-link" to="/shop">Continue shopping</Link>
              </aside>
            </div>
          )}
        </>
      )}
    </div>
  );
}
