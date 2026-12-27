import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError, type CustomerAddress } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import type { CartDto, CheckoutOptionsDto, QuoteDto } from "./api";

export function CheckoutPage() {
  const { loading, user, csrfToken } = useAuth();
  const navigate = useNavigate();

  const [options, setOptions] = useState<CheckoutOptionsDto | null>(null);
  const [cart, setCart] = useState<CartDto | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState("");
  const [deliveryOptionId, setDeliveryOptionId] = useState<"standard" | "express">("standard");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [coinsInput, setCoinsInput] = useState("0");
  const [appliedCoins, setAppliedCoins] = useState(0);
  const [quote, setQuote] = useState<QuoteDto | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CARD" | "NETBANKING" | "WALLET" | "COD">("COD");
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [placing, setPlacing] = useState(false);

  const [idempotencyKey] = useState(() => `chk_${crypto.randomUUID()}`);

  useEffect(() => {
    document.title = "Checkout | THE MEMENTO";
  }, []);

  const refreshQuote = useCallback(
    async (
      delivery: "standard" | "express",
      coupon: string | null,
      coins = 0,
      method: "UPI" | "CARD" | "NETBANKING" | "WALLET" | "COD" = paymentMethod,
      selectedAddressId: string = addressId,
    ) => {
      try {
        const q = await apiRequest<QuoteDto>("/cart/quote", {
          method: "POST",
          csrfToken,
          body: {
            deliveryOptionId: delivery,
            couponCode: coupon,
            coinsToRedeem: coins,
            paymentMethod: method,
            ...(selectedAddressId ? { addressId: selectedAddressId } : {}),
          },
        });
        setQuote(q);
        if (coupon && q.coupon.message) setNotice(q.coupon.message);
        else if (coins > 0 && q.coinMessage) setNotice(q.coinMessage);
      } catch (err) {
        setError(err instanceof ClientApiError ? err.message : "Could not calculate quote.");
      }
    },
    [csrfToken, paymentMethod, addressId],
  );

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiRequest<CheckoutOptionsDto>("/checkout/options"),
      apiRequest<CartDto>("/cart"),
      apiRequest<{ items: CustomerAddress[] }>("/me/addresses"),
    ])
      .then(([opt, crt, addr]) => {
        setOptions(opt);
        setCart(crt);
        setAddresses(addr.items);
        const def = addr.items.find((a) => a.isDefault) ?? addr.items[0];
        if (def) setAddressId(def.id);
        const enabledMethod = opt.paymentMethods.find((m) => m.enabled);
        const nextMethod = enabledMethod?.id ?? "COD";
        if (enabledMethod) setPaymentMethod(nextMethod);
        if (crt.items.length > 0) void refreshQuote("standard", null, 0, nextMethod, def?.id ?? "");
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load checkout."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function applyCoupon(event: FormEvent) {
    event.preventDefault();
    setError("");
    const code = couponInput.trim().toUpperCase() || null;
    setAppliedCoupon(code);
    await refreshQuote(deliveryOptionId, code, appliedCoins);
  }

  async function applyCoins(event: FormEvent) {
    event.preventDefault();
    setError("");
    const requested = Math.max(0, Math.floor(Number(coinsInput) || 0));
    setAppliedCoins(requested);
    await refreshQuote(deliveryOptionId, appliedCoupon, requested);
  }

  async function placeOrder(event: FormEvent) {
    event.preventDefault();
    if (!cart || !addressId) {
      setError("Select a delivery address first.");
      return;
    }
    setPlacing(true);
    setError("");
    try {
      const response = await fetch("/api/v1/checkout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
        body: JSON.stringify({
          cartVersion: cart.version,
          addressId,
          deliveryOptionId,
          couponCode: appliedCoupon,
          coinsToRedeem: quote?.coinsApplied ?? 0,
          paymentMethod,
          policyAccepted,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new ClientApiError(response.status, payload?.error?.code ?? "CHECKOUT_FAILED", payload?.error?.message ?? "Order could not be placed.");
      }
      navigate(`/payment/${encodeURIComponent(payload.paymentReference)}`, { replace: true });
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Order could not be placed.");
    } finally {
      setPlacing(false);
    }
  }

  if (loading) return <div className="shell shop-page"><LoadingState label="Preparing checkout…" /></div>;
  if (!user) {
    return (
      <div className="shell shop-page">
        <Breadcrumbs current="Checkout" />
        <section className="account-gate">
          <p className="eyebrow">Sign in required</p>
          <h1>Secure checkout.</h1>
          <p>Sign in to select your delivery address and place your order securely.</p>
          <Button asChild><Link to="/login">Sign in</Link></Button>
        </section>
      </div>
    );
  }

  if (cart && cart.items.length === 0) {
    return (
      <div className="shell shop-page">
        <Breadcrumbs current="Checkout" />
        <EmptyState title="Your bag is empty" description="Add keepsakes to your bag before checking out." action={<Button asChild><Link to="/shop">Browse shop</Link></Button>} />
      </div>
    );
  }

  return (
    <div className="shell shop-page">
      <Breadcrumbs current="Checkout" />
      <header className="photo-intro">
        <p className="eyebrow">Secure checkout</p>
        <h1>Complete your order.</h1>
        <p className="photo-description">All totals, taxes, discounts and stock availability are verified on the server.</p>
      </header>

      {error && <ErrorState title="Checkout notice" description={error} />}
      {notice && <Notification>{notice}</Notification>}

      {!cart || !options ? (
        <LoadingState label="Loading checkout…" />
      ) : (
        <div className="commerce-layout">
          <form id="checkout-form" className="account-stack" onSubmit={placeOrder}>
            <Card className="account-panel">
              <h2>1. Delivery address</h2>
              {addresses.length === 0 ? (
                <EmptyState
                  title="No saved addresses"
                  description="Add a delivery address in your account before placing an order."
                  action={<Button asChild variant="outline"><Link to="/account/addresses">Add delivery address</Link></Button>}
                />
              ) : (
                <div className="choice-list">
                  {addresses.map((addr) => (
                    <label key={addr.id} className="choice-card">
                      <input
                        type="radio"
                        name="address"
                        checked={addressId === addr.id}
                        onChange={() => {
                          setAddressId(addr.id);
                          void refreshQuote(deliveryOptionId, appliedCoupon, appliedCoins, paymentMethod, addr.id);
                        }}
                      />
                      <div>
                        <strong>{addr.label} · {addr.recipientName}</strong>
                        <p>{addr.line1}{addr.line2 ? ", " + addr.line2 : ""}, {addr.city}, {addr.state} {addr.postalCode}</p>
                        <p>{addr.phone}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
              <Link className="text-link" to="/account/addresses">Manage or add addresses</Link>
            </Card>

            <Card className="account-panel">
              <h2>2. Delivery option</h2>
              <div className="choice-list">
                {options.deliveryOptions.map((opt) => (
                  <label key={opt.id} className="choice-card">
                    <input
                      type="radio"
                      name="delivery"
                      checked={deliveryOptionId === opt.id}
                      onChange={() => {
                        setDeliveryOptionId(opt.id);
                        void refreshQuote(opt.id, appliedCoupon, appliedCoins);
                      }}
                    />
                    <div>
                      <strong>{opt.label}</strong>
                      <p>{opt.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </Card>

            <Card className="account-panel">
              <h2>3. Payment method</h2>
              {!options.razorpayConfigured && (
                <Notification>
                  Online Razorpay payments await sandbox or live credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET). Cash on Delivery is active for testing.
                </Notification>
              )}
              <div className="choice-list">
                {options.paymentMethods.map((method) => (
                  <label key={method.id} className={`choice-card${!method.enabled ? " choice-disabled" : ""}`}>
                    <input
                      type="radio"
                      name="payment"
                      disabled={!method.enabled}
                      checked={paymentMethod === method.id}
                      onChange={() => {
                        setPaymentMethod(method.id);
                        void refreshQuote(deliveryOptionId, appliedCoupon, appliedCoins, method.id, addressId);
                      }}
                    />
                    <div><strong>{method.label}</strong></div>
                  </label>
                ))}
              </div>
            </Card>

            <Card className="account-panel">
              <h2>4. Policy acknowledgement</h2>
              <label className="checkbox-row">
                <input type="checkbox" checked={policyAccepted} onChange={(e) => setPolicyAccepted(e.target.checked)} required />
                <span>
                  I agree to the <Link className="text-link inline-policy-link" to="/policies/terms">Terms</Link>,{" "}
                  <Link className="text-link inline-policy-link" to="/policies/shipping">Shipping</Link> and{" "}
                  <Link className="text-link inline-policy-link" to="/policies/refunds">Refund policies</Link>.
                </span>
              </label>
            </Card>
          </form>

          <aside className="commerce-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            <ul className="summary-items">
              {cart.items.map((item) => (
                <li key={item.id}>
                  <span>{item.productName} ({item.variantLabel}) × {item.quantity}</span>
                  <strong>{formatMoney(item.lineSubtotalMinor, item.currency)}</strong>
                </li>
              ))}
            </ul>

            <form onSubmit={applyCoupon} className="coupon-row">
              <FormField id="coupon-code" label="Coupon code">
                <Input id="coupon-code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Optional code" />
              </FormField>
              <Button type="submit" variant="outline">Apply</Button>
            </form>

            {quote?.rewardsAvailable && (
              <form onSubmit={applyCoins} className="coupon-row">
                <FormField id="coins-redeem" label={`Reward coins (${quote.availableCoins ?? 0} available)`}>
                  <Input
                    id="coins-redeem"
                    type="number"
                    min={0}
                    max={quote.availableCoins ?? 0}
                    value={coinsInput}
                    onChange={(e) => setCoinsInput(e.target.value)}
                  />
                </FormField>
                <Button type="submit" variant="outline">Redeem</Button>
                {appliedCoins > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCoinsInput("0");
                      setAppliedCoins(0);
                      void refreshQuote(deliveryOptionId, appliedCoupon, 0);
                    }}
                  >
                    Clear
                  </Button>
                )}
              </form>
            )}
            {quote?.coinMessage && <p className="sample-note">{quote.coinMessage}</p>}

            {quote && (
              <dl className="summary-lines">
                <div><dt>Subtotal</dt><dd>{formatMoney(quote.subtotalMinor, quote.currency)}</dd></div>
                {quote.discountMinor > 0 && (
                  <div><dt>Discount ({quote.coupon.code})</dt><dd>−{formatMoney(quote.discountMinor, quote.currency)}</dd></div>
                )}
                {quote.coinDiscountMinor > 0 && (
                  <div><dt>Coins redeemed ({quote.coinsApplied})</dt><dd>−{formatMoney(quote.coinDiscountMinor, quote.currency)}</dd></div>
                )}
                <div><dt>Shipping ({quote.deliveryOption.label})</dt><dd>{quote.shippingMinor === 0 ? "Free" : formatMoney(quote.shippingMinor, quote.currency)}</dd></div>
                {(quote.codSurchargeMinor ?? 0) > 0 && (
                  <div><dt>{quote.codSurchargeReason ?? "COD handling fee"}</dt><dd>{formatMoney(quote.codSurchargeMinor ?? 0, quote.currency)}</dd></div>
                )}
                <div><dt>Tax ({(quote.taxRateBps / 100).toFixed(0)}% est.)</dt><dd>{formatMoney(quote.taxMinor, quote.currency)}</dd></div>
                <div className="summary-total"><dt>Total</dt><dd>{formatMoney(quote.totalMinor, quote.currency)}</dd></div>
              </dl>
            )}

            <Button type="submit" form="checkout-form" disabled={placing || addresses.length === 0 || !policyAccepted}>
              {placing ? "Placing order…" : "Place order"} <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </aside>
        </div>
      )}
    </div>
  );
}
