import { useEffect, useState } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import { formatStatusLabel, type PaymentIntentDto } from "./api";

export function PaymentStatusPage() {
  const { reference = "" } = useParams();
  const { csrfToken } = useAuth();
  const [intent, setIntent] = useState<PaymentIntentDto | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function loadStatus() {
    apiRequest<PaymentIntentDto>(`/payment-intents/${encodeURIComponent(reference)}`)
      .then(setIntent)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load payment status."));
  }

  useEffect(() => {
    document.title = "Payment status | THE MEMENTO";
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  async function retryAttempt() {
    setError("");
    setNotice("");
    try {
      const res = await apiRequest<{ provider: string; message?: string }>(`/payment-intents/${encodeURIComponent(reference)}/attempts`, {
        method: "POST",
        csrfToken,
      });
      setNotice(res.message ?? "Payment attempt initiated.");
      loadStatus();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not restart payment.");
    }
  }

  return (
    <div className="shell shop-page">
      <Breadcrumbs current="Payment status" />
      {!intent && !error ? (
        <LoadingState label="Checking verified payment status…" />
      ) : error && !intent ? (
        <ErrorState title="Payment status unavailable" description={error} action={<Button asChild><Link to="/account/orders">My orders</Link></Button>} />
      ) : intent && (
        <Card className="payment-status-card">
          {intent.status === "PAID" ? (
            <CheckCircle2 size={36} aria-hidden="true" />
          ) : intent.status === "FAILED" ? (
            <XCircle size={36} aria-hidden="true" />
          ) : (
            <Clock size={36} aria-hidden="true" />
          )}
          <p className="eyebrow">Reference · {intent.publicReference}</p>
          <h1>
            {intent.status === "PAID"
              ? "Payment verified."
              : intent.status === "FAILED"
                ? "Payment failed."
                : intent.provider === "COD"
                  ? "Order confirmed (Cash on Delivery)."
                  : "Payment pending verification."}
          </h1>
          <p className="account-muted">
            Order {intent.order.orderNumber} · Order status: <strong>{formatStatusLabel(intent.order.orderStatus)}</strong> · Payment status: <strong>{formatStatusLabel(intent.order.paymentStatus)}</strong>
          </p>
          <p className="product-price">{formatMoney(intent.amountMinor, intent.currency)}</p>

          {error && <Notification tone="error">{error}</Notification>}
          {notice && <Notification>{notice}</Notification>}

          {intent.status !== "PAID" && intent.provider !== "COD" && (
            <Notification>
              Payments are confirmed only after server-side Razorpay signature verification or webhook confirmation.
              {!intent.razorpayConfigured && " Razorpay credentials are not currently configured."}
            </Notification>
          )}

          <div className="photo-actions">
            <Button asChild><Link to={`/account/orders/${intent.order.id}`}>View order & receipt</Link></Button>
            {intent.status !== "PAID" && (
              <Button type="button" variant="outline" onClick={loadStatus}>Refresh status</Button>
            )}
            {intent.status === "FAILED" && intent.razorpayConfigured && (
              <Button type="button" variant="outline" onClick={retryAttempt}>Retry payment</Button>
            )}
            <Button asChild variant="outline"><Link to="/shop">Continue shopping</Link></Button>
          </div>
        </Card>
      )}
    </div>
  );
}
