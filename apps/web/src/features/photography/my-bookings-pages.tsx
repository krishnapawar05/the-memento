import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatStatusLabel } from "@/features/commerce/api";
import { formatMoney } from "@/features/shop/api";

type BookingItem = {
  id: string;
  bookingNumber: string;
  slotDate: string;
  startTime: string;
  endTime: string;
  eventLocation: string;
  requirements: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentMode: string;
  totalMinor: number;
  advanceDueMinor: number;
  paidMinor: number;
  currency: string;
  service: { slug: string; title: string };
  package: { slug: string; title: string };
  payments: Array<{ id: string; kind: string; amountMinor: number; status: string; createdAt: string }>;
};

export function MyBookingsListPage() {
  const { loading, user } = useAuth();
  const [items, setItems] = useState<BookingItem[] | null>(null);
  const [today, setToday] = useState("");
  const [tab, setTab] = useState<"upcoming" | "history">("upcoming");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "My bookings | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ items: BookingItem[]; today: string }>("/bookings")
      .then((res) => {
        setItems(res.items);
        setToday(res.today);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load bookings."));
  }, [user]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking your session…" /></div>;
  if (!user) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="My Bookings" />
        <section className="account-gate">
          <p className="eyebrow">Sign in required</p>
          <h1>Your photography bookings.</h1>
          <Button asChild><Link to="/login">Sign in</Link></Button>
        </section>
      </div>
    );
  }

  const filtered = (items ?? []).filter((b) => {
    const isPast = b.slotDate < today || ["CANCELLED", "REJECTED", "COMPLETED"].includes(b.bookingStatus);
    return tab === "upcoming" ? !isPast : isPast;
  });

  return (
    <div className="shell account-page">
      <Breadcrumbs current="My Bookings" />
      <header className="account-header">
        <div>
          <p className="eyebrow">My account</p>
          <h1>My bookings</h1>
        </div>
        <Button asChild variant="outline"><Link to="/photography">Book photography</Link></Button>
      </header>
      <div className="gallery-switch" role="group" aria-label="Booking view">
        <button type="button" aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>Upcoming</button>
        <button type="button" aria-pressed={tab === "history"} onClick={() => setTab("history")}>History</button>
      </div>
      {error && <ErrorState title="Bookings unavailable" description={error} />}
      {items === null && !error ? (
        <LoadingState label="Loading bookings…" />
      ) : filtered.length === 0 ? (
        <EmptyState title={tab === "upcoming" ? "No upcoming bookings" : "No past bookings"} description="Photography bookings you make will appear here." action={<Button asChild><Link to="/photography">Explore services</Link></Button>} />
      ) : (
        <div className="account-stack" style={{ marginTop: "1.25rem" }}>
          {filtered.map((b) => (
            <Card key={b.id} className="order-row">
              <div>
                <p className="eyebrow">{b.bookingNumber} · {b.slotDate} ({b.startTime}–{b.endTime})</p>
                <h2><Link to={`/account/bookings/${b.id}`}>{b.service.title} — {b.package.title}</Link></h2>
                <p className="account-muted">
                  Status: <strong>{formatStatusLabel(b.bookingStatus)}</strong> · Payment: <strong>{formatStatusLabel(b.paymentStatus)}</strong>
                </p>
              </div>
              <div className="order-row-side">
                <p className="product-price">{b.totalMinor > 0 ? formatMoney(b.totalMinor, b.currency) : "On request"}</p>
                <Button asChild variant="outline"><Link to={`/account/bookings/${b.id}`}>View details</Link></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function BookingDetailPage() {
  const { id = "" } = useParams();
  const { loading, user, csrfToken } = useAuth();
  const [booking, setBooking] = useState<BookingItem | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("09:00");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<BookingItem>(`/bookings/${encodeURIComponent(id)}`);
      setBooking(data);
      setNewDate(data.slotDate);
      setNewTime(data.startTime);
      document.title = `${data.bookingNumber} | THE MEMENTO`;
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Booking not found.");
    }
  }, [id]);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  async function cancel() {
    setError("");
    setNotice("");
    try {
      await apiRequest(`/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST", csrfToken });
      setNotice("Booking cancelled and slot released.");
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not cancel booking.");
    }
  }

  async function reschedule(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest(`/bookings/${encodeURIComponent(id)}/reschedule`, {
        method: "POST",
        csrfToken,
        body: { slotDate: newDate, startTime: newTime },
      });
      setNotice("Booking rescheduled to your new time slot.");
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not reschedule booking.");
    }
  }

  if (loading) return <div className="shell account-page"><LoadingState label="Loading booking…" /></div>;
  if (!user) return <div className="shell account-page"><Breadcrumbs current="Booking details" /><Button asChild><Link to="/login">Sign in</Link></Button></div>;

  const canModify = booking && ["PENDING_HOLD", "PENDING_APPROVAL", "CONFIRMED"].includes(booking.bookingStatus);

  return (
    <div className="shell account-page">
      <Breadcrumbs current={booking?.bookingNumber ?? "Booking details"} />
      <header className="account-header">
        <div>
          <p className="eyebrow">Booking details</p>
          <h1>{booking?.bookingNumber ?? "Booking"}</h1>
        </div>
        <Button asChild variant="outline"><Link to="/account/bookings"><ArrowLeft size={16} aria-hidden="true" /> My bookings</Link></Button>
      </header>
      {error && <ErrorState title="Booking notice" description={error} />}
      {notice && <Notification>{notice}</Notification>}
      {!booking && !error ? (
        <LoadingState label="Loading booking…" />
      ) : booking && (
        <div className="commerce-layout">
          <div className="account-stack">
            <Card className="account-panel">
              <h2>{booking.service.title} — {booking.package.title}</h2>
              <p>Date: <strong>{booking.slotDate}</strong> · Slot: <strong>{booking.startTime}–{booking.endTime}</strong></p>
              <p>Location: {booking.eventLocation}</p>
              {booking.requirements && <p>Notes: {booking.requirements}</p>}
              <p>Status: <strong>{formatStatusLabel(booking.bookingStatus)}</strong> · Payment: <strong>{formatStatusLabel(booking.paymentStatus)}</strong></p>
              {canModify && (
                <div className="photo-actions">
                  <Button type="button" variant="outline" onClick={cancel}>Cancel booking</Button>
                </div>
              )}
            </Card>
            {canModify && (
              <Card className="account-panel">
                <h2>Reschedule</h2>
                <form className="auth-form" onSubmit={reschedule}>
                  <FormField id="resc-date" label="New date"><Input id="resc-date" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required /></FormField>
                  <FormField id="resc-time" label="Time slot">
                    <select id="resc-time" className="ui-select" value={newTime} onChange={(e) => setNewTime(e.target.value)}>
                      <option value="09:00">Morning (09:00–12:00)</option>
                      <option value="13:00">Afternoon (13:00–16:00)</option>
                      <option value="17:00">Golden hour (17:00–20:00)</option>
                    </select>
                  </FormField>
                  <Button type="submit" variant="outline">Request reschedule</Button>
                </form>
              </Card>
            )}
          </div>
          <aside className="commerce-summary">
            <h2>Payment summary</h2>
            <dl className="summary-lines">
              <div><dt>Total</dt><dd>{booking.totalMinor > 0 ? formatMoney(booking.totalMinor, booking.currency) : "On request"}</dd></div>
              <div><dt>Advance due</dt><dd>{formatMoney(booking.advanceDueMinor, booking.currency)}</dd></div>
              <div><dt>Paid</dt><dd>{formatMoney(booking.paidMinor, booking.currency)}</dd></div>
            </dl>
          </aside>
        </div>
      )}
    </div>
  );
}
