import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney, type WishlistRow } from "./api";
import { ProductAssetImage } from "./components";

export function WishlistPage() {
  const { loading, user, csrfToken } = useAuth();
  const [items, setItems] = useState<WishlistRow[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "Wishlist | THE MEMENTO";
  }, []);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ items: WishlistRow[] }>("/me/wishlist");
      setItems(res.items);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not load wishlist.");
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(productId: string) {
    setNotice("");
    try {
      await apiRequest(`/me/wishlist/${productId}`, { method: "DELETE", csrfToken });
      setItems((prev) => prev ? prev.filter((item) => item.product.id !== productId) : prev);
      setNotice("Removed from wishlist.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not remove item.");
    }
  }

  if (loading) return <div className="shell account-page"><LoadingState label="Checking your session…" /></div>;
  if (!user) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="Wishlist" />
        <section className="account-gate">
          <p className="eyebrow">Sign in required</p>
          <h1>Your saved keepsakes.</h1>
          <p>Sign in to view and manage products saved to your wishlist.</p>
          <div className="photo-actions">
            <Button asChild><Link to="/login">Sign in</Link></Button>
            <Button asChild variant="outline"><Link to="/shop">Explore the shop</Link></Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="shell account-page">
      <Breadcrumbs current="Wishlist" />
      <header className="account-header">
        <div>
          <p className="eyebrow">My account</p>
          <h1>Wishlist</h1>
        </div>
        <Button asChild variant="outline"><Link to="/shop">Continue shopping</Link></Button>
      </header>
      {error && <ErrorState title="Wishlist unavailable" description={error} />}
      {notice && <Notification>{notice}</Notification>}
      {items === null && !error ? (
        <LoadingState label="Loading wishlist…" />
      ) : items && items.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Save favourite frames, albums and personalised gifts while you browse."
          action={<Button asChild><Link to="/shop">Browse keepsakes</Link></Button>}
        />
      ) : items && (
        <div className="shop-grid">
          {items.map((row) => (
            <Card key={row.id} className="shop-card">
              <Link to={`/shop/products/${row.product.slug}`} className="media-tile shop-card-image">
                {row.product.image && <ProductAssetImage asset={row.product.image.asset} alt={row.product.image.alt} />}
              </Link>
              <div className="shop-card-body">
                <p className="eyebrow">{row.product.category.name}</p>
                <Link to={`/shop/products/${row.product.slug}`}><h2 className="shop-card-title">{row.product.name}</h2></Link>
                <p className="shop-card-price">{row.product.fixture ? "Example " : ""}{formatMoney(row.product.minPriceMinor, row.product.currency)}</p>
                <div className="photo-actions">
                  <Button asChild variant="outline"><Link to={`/shop/products/${row.product.slug}`}>View</Link></Button>
                  <Button type="button" variant="outline" onClick={() => remove(row.product.id)}>
                    <Trash2 size={15} aria-hidden="true" /> Remove
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
