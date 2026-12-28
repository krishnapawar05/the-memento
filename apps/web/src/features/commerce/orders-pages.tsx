import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import { formatStatusLabel, type OrderDetailDto, type OrderSummaryDto } from "./api";

export function OrdersListPage() {
  const { loading, user } = useAuth();
  const [items, setItems] = useState<OrderSummaryDto[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "My orders | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ items: OrderSummaryDto[] }>("/orders")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load orders."));
  }, [user]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking your session…" /></div>;
  if (!user) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="My Orders" />
        <section className="account-gate">
          <p className="eyebrow">Sign in required</p>
          <h1>Your order history.</h1>
          <Button asChild><Link to="/login">Sign in</Link></Button>
        </section>
      </div>
    );
  }

  return (
    <div className="shell account-page">
      <Breadcrumbs current="My Orders" />
      <header className="account-header">
        <div>
          <p className="eyebrow">My account</p>
          <h1>My orders</h1>
        </div>
        <Button asChild variant="outline"><Link to="/account">Account overview</Link></Button>
      </header>
      {error && <ErrorState title="Orders unavailable" description={error} />}
      {items === null && !error ? (
        <LoadingState label="Loading orders…" />
      ) : items && items.length === 0 ? (
        <EmptyState title="No orders yet" description="Orders you place will appear here with tracking and receipts." action={<Button asChild><Link to="/shop">Explore the shop</Link></Button>} />
      ) : items && (
        <div className="account-stack">
          {items.map((order) => (
            <Card key={order.id} className="order-row">
              <div>
                <p className="eyebrow">{order.orderNumber} · {new Date(order.createdAt).toLocaleDateString()}</p>
                <h2><Link to={`/account/orders/${order.id}`}>{order.items[0]?.productName ?? "Order"}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ""}</Link></h2>
                <p className="account-muted">
                  Order: <strong>{formatStatusLabel(order.orderStatus)}</strong> · Payment: <strong>{formatStatusLabel(order.paymentStatus)}</strong> ({order.paymentMethod})
                </p>
              </div>
              <div className="order-row-side">
                <p className="product-price">{formatMoney(order.totalMinor, order.currency)}</p>
                <Button asChild variant="outline"><Link to={`/account/orders/${order.id}`}>View details</Link></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function OrderDetailPage() {
  const { id = "" } = useParams();
  const { loading, user, csrfToken } = useAuth();
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<OrderDetailDto>(`/orders/${encodeURIComponent(id)}`);
      setOrder(data);
      document.title = `Order ${data.orderNumber} | THE MEMENTO`;
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Order not found.");
    }
  }, [id]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  async function cancelOrder() {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/orders/${encodeURIComponent(id)}/cancel`, { method: "POST", csrfToken });
      setNotice("Order cancelled and held inventory released.");
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not cancel order.");
    }
  }

  if (loading) return <div className="shell account-page"><LoadingState label="Loading order…" /></div>;
  if (!user) return <div className="shell account-page"><Breadcrumbs current="Order details" /><Button asChild><Link to="/login">Sign in</Link></Button></div>;

  return (
    <div className="shell account-page order-receipt">
      <Breadcrumbs current={order?.orderNumber ?? "Order details"} />
      <div className="account-header">
        <div>
          <p className="eyebrow">Order receipt & tracking</p>
          <h1>{order?.orderNumber ?? "Order details"}</h1>
        </div>
        <Button asChild variant="outline"><Link to="/account/orders"><ArrowLeft size={16} aria-hidden="true" /> All orders</Link></Button>
      </div>
      {error && <ErrorState title="Order unavailable" description={error} />}
      {notice && <Notification>{notice}</Notification>}
      {!order && !error ? (
        <LoadingState label="Loading order details…" />
      ) : order && (
        <div className="commerce-layout">
          <div className="account-stack">
            <Card className="account-panel">
              <h2>Status</h2>
              <p>Order status: <strong>{formatStatusLabel(order.orderStatus)}</strong></p>
              <p>Payment status: <strong>{formatStatusLabel(order.paymentStatus)}</strong> ({order.paymentMethod})</p>
              {["PENDING_CONFIRMATION", "CONFIRMED"].includes(order.orderStatus) && (
                <div className="photo-actions">
                  <Button type="button" variant="outline" onClick={cancelOrder}>Cancel order</Button>
                </div>
              )}
            </Card>

            <Card className="account-panel">
              <h2>Items</h2>
              <ul className="summary-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      <strong>{item.productName}</strong> — {item.variantLabel} ({item.sku}) × {item.quantity}
                      {item.customisationSnapshot && (
                        <small className="block-meta">
                          Personalised · Print check: {item.customisationSnapshot.printCheckStatus ?? "—"}
                        </small>
                      )}
                    </span>
                    <strong>{formatMoney(item.lineSubtotalMinor, item.currency)}</strong>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="account-panel">
              <h2>Tracking timeline</h2>
              <ul className="timeline-list">
                {order.events.map((event) => (
                  <li key={event.id}>
                    <strong>{formatStatusLabel(event.newStatus)}</strong>
                    <p>{event.note}{event.trackingRef ? ` · Tracking: ${event.trackingRef}` : ""}</p>
                    <small>{new Date(event.createdAt).toLocaleString()}</small>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <aside className="commerce-summary">
            <h2>Summary</h2>
            <dl className="summary-lines">
              <div><dt>Subtotal</dt><dd>{formatMoney(order.subtotalMinor, order.currency)}</dd></div>
              {order.discountMinor > 0 && <div><dt>Discount</dt><dd>−{formatMoney(order.discountMinor, order.currency)}</dd></div>}
              <div><dt>Shipping</dt><dd>{formatMoney(order.shippingMinor, order.currency)}</dd></div>
              <div><dt>Tax</dt><dd>{formatMoney(order.taxMinor, order.currency)}</dd></div>
              <div className="summary-total"><dt>Total</dt><dd>{formatMoney(order.totalMinor, order.currency)}</dd></div>
            </dl>
            <div>
              <p className="eyebrow">Shipping snapshot</p>
              <p>{order.addressSnapshot.recipientName}</p>
              <p className="account-muted">{order.addressSnapshot.line1}{order.addressSnapshot.line2 ? ", " + order.addressSnapshot.line2 : ""}, {order.addressSnapshot.city}, {order.addressSnapshot.state} {order.addressSnapshot.postalCode}</p>
              <p className="account-muted">{order.addressSnapshot.phone}</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
