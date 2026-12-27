import { useSiteSettings } from "@/app/site-settings";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card, SectionHeading } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { AccountShell } from "@/features/account/account-pages";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type FaqItem = {
  id: string;
  category: string;
  question: string;
  answer: string;
};

type TicketSummary = {
  id: string;
  ticketNumber: string;
  category: "GENERAL" | "ORDER_COMPLAINT" | "BOOKING_ENQUIRY" | "CUSTOMISATION";
  subject: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  createdAt: string;
  _count: { messages: number };
};

type TicketDetail = Omit<TicketSummary, "_count"> & {
  orderId: string | null;
  bookingId: string | null;
  messages: Array<{
    id: string;
    senderRole: "CUSTOMER" | "STAFF";
    body: string;
    createdAt: string;
  }>;
};


export function ContactPage() {
  const details = useSiteSettings();
  const number = (details?.whatsappNumber || import.meta.env.VITE_WHATSAPP_NUMBER || "").replace(/[^\d]/g, "");
  const whatsappNumber = /^[1-9]\d{6,14}$/.test(number) ? number : null;
  const { user } = useAuth();
  const [name, setName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("General enquiry");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Contact & Support | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.displayName);
      setEmail((prev) => prev || user.email);
    }
  }, [user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    setError("");
    try {
      await apiRequest("/contact-enquiries", {
        method: "POST",
        body: { name, email, phone: phone.trim() || undefined, topic, message },
      });
      setMessage("");
      setNotice("Your enquiry has been recorded.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not send enquiry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="shell community-page">
      <Breadcrumbs current="Contact & support" />
      <header className="photo-intro">
        <p className="eyebrow">B2World · THE MEMENTO</p>
        <h1>How can we help?</h1>
        <p className="photo-description">
          Send an enquiry about photography bookings, personalised keepsakes, or existing orders.
        </p>
      </header>

      <div className="community-two-col">
        <Card className="account-panel">
          <h2>Send an enquiry</h2>
          {error && <Notification tone="error">{error}</Notification>}
          {notice && <Notification>{notice}</Notification>}
          <form className="auth-form" onSubmit={handleSubmit}>
            <FormField id="contact-name" label="Full name">
              <Input id="contact-name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
            </FormField>
            <FormField id="contact-email" label="Email address">
              <Input id="contact-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
            <FormField id="contact-phone" label="Phone (optional)">
              <Input id="contact-phone" type="tel" maxLength={24} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </FormField>
            <FormField id="contact-topic" label="Topic">
              <select id="contact-topic" className="ui-input" value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="General enquiry">General enquiry</option>
                <option value="Photography booking enquiry">Photography booking enquiry</option>
                <option value="Order support">Order support</option>
                <option value="Custom product help">Custom product help</option>
              </select>
            </FormField>
            <FormField id="contact-message" label="Message">
              <textarea
                id="contact-message"
                className="ui-input community-textarea"
                rows={5}
                required
                minLength={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </FormField>
            <Button type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send enquiry"}</Button>
          </form>
        </Card>

        <div className="account-stack">
          <Card className="account-panel">
            <p className="eyebrow">Direct support</p>
            <h2>WhatsApp & tickets</h2>
            {whatsappNumber ? (
              <Button asChild variant="outline">
                <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">
                  <MessageSquare size={16} aria-hidden="true" /> Chat on WhatsApp
                </a>
              </Button>
            ) : (
              <p className="sample-note">
                Official WhatsApp support is awaiting an approved B2World contact number.
              </p>
            )}
            <div className="photo-actions">
              <Button asChild variant="outline"><Link to="/account/support">Open support tickets</Link></Button>
              <Button asChild variant="outline"><Link to="/faq">Read FAQ</Link></Button>
            </div>
          </Card>

          <Card className="account-panel">
            <p className="eyebrow">Studio information</p>
            {details && (details.supportEmail || details.supportPhone || details.studioAddress || details.businessHours) ? (
              <address className="studio-contact">
                {details.isFixture && <small>Preview contact details</small>}
                {details.supportEmail && <a href={"mailto:" + details.supportEmail}>{details.supportEmail}</a>}
                {details.supportPhone && <a href={"tel:" + details.supportPhone.replace(/[^+\d]/g, "")}>{details.supportPhone}</a>}
                {details.studioAddress && <p>{details.studioAddress}</p>}
                {details.businessHours && <p>{details.businessHours}</p>}
              </address>
            ) : <p>Use the enquiry form to contact the studio. Public contact details are awaiting approval.</p>}
            <Link className="text-link" to="/feedback">Share feedback or a review</Link>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function FaqPage() {
  const [items, setItems] = useState<FaqItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "FAQ | THE MEMENTO";
    apiRequest<{ items: FaqItem[] }>("/faqs")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load FAQ."));
  }, []);

  return (
    <div className="shell community-page">
      <Breadcrumbs current="FAQ" />
      <header className="photo-intro">
        <p className="eyebrow">Help centre</p>
        <h1>Frequently asked questions</h1>
        <p className="photo-description">Common questions about bookings, personalised prints, galleries and support.</p>
      </header>
      {error && <ErrorState title="FAQ unavailable" description={error} />}
      {!error && !items && <LoadingState label="Loading questions…" />}
      {items && items.length === 0 && (
        <EmptyState
          title="No published FAQs yet"
          description="Approved answers will appear here once published by the studio."
          action={<Button asChild variant="outline"><Link to="/contact">Contact support</Link></Button>}
        />
      )}
      {items && items.length > 0 && (
        <div className="faq-list">
          {items.map((item) => (
            <details key={item.id} className="faq-item">
              <summary>
                <span className="eyebrow">{item.category}</span>
                <strong>{item.question}</strong>
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

export function SupportTicketsPage() {
  const { user, csrfToken } = useAuth();
  const [items, setItems] = useState<TicketSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<TicketSummary["category"]>("GENERAL");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    setLoading(true);
    apiRequest<{ items: TicketSummary[] }>("/support-tickets")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load tickets."))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const created = await apiRequest<TicketDetail>("/support-tickets", {
        method: "POST",
        csrfToken,
        body: {
          category,
          subject,
          message,
          orderId: orderId.trim() || null,
          bookingId: bookingId.trim() || null,
        },
      });
      setSubject("");
      setMessage("");
      setOrderId("");
      setBookingId("");
      setNotice(`Support ticket ${created.ticketNumber} created.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create support ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AccountShell title="Support tickets">
      <div className="account-stack">
        <Card className="account-panel">
          <h2>Open a support ticket</h2>
          {error && <Notification tone="error">{error}</Notification>}
          {notice && <Notification>{notice}</Notification>}
          <form className="auth-form" onSubmit={handleCreate}>
            <FormField id="ticket-category" label="Category">
              <select
                id="ticket-category"
                className="ui-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketSummary["category"])}
              >
                <option value="GENERAL">General help</option>
                <option value="ORDER_COMPLAINT">Order complaint</option>
                <option value="BOOKING_ENQUIRY">Photography booking enquiry</option>
                <option value="CUSTOMISATION">Customisation issue</option>
              </select>
            </FormField>
            <FormField id="ticket-subject" label="Subject">
              <Input id="ticket-subject" required minLength={3} maxLength={140} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </FormField>
            {category === "ORDER_COMPLAINT" && (
              <FormField id="ticket-order-id" label="Order ID (optional)">
                <Input id="ticket-order-id" value={orderId} onChange={(e) => setOrderId(e.target.value)} />
              </FormField>
            )}
            {category === "BOOKING_ENQUIRY" && (
              <FormField id="ticket-booking-id" label="Booking ID (optional)">
                <Input id="ticket-booking-id" value={bookingId} onChange={(e) => setBookingId(e.target.value)} />
              </FormField>
            )}
            <FormField id="ticket-message" label="Details">
              <textarea
                id="ticket-message"
                className="ui-input community-textarea"
                rows={4}
                required
                minLength={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </FormField>
            <Button type="submit" disabled={submitting}>{submitting ? "Creating…" : "Create ticket"}</Button>
          </form>
        </Card>

        <section aria-labelledby="ticket-history-title" className="account-stack">
          <SectionHeading id="ticket-history-title" title="Your ticket history" />
          {loading ? (
            <LoadingState label="Loading support tickets…" />
          ) : items.length === 0 ? (
            <EmptyState title="No support tickets yet" description="Tickets you open will remain tracked here." />
          ) : (
            <div className="table-scroll">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Subject</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Messages</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((ticket) => (
                    <tr key={ticket.id}>
                      <td><Link className="text-link" to={`/account/support/${ticket.id}`}>{ticket.ticketNumber}</Link></td>
                      <td>{ticket.subject}</td>
                      <td>{ticket.category.replace(/_/g, " ")}</td>
                      <td>{ticket.status.replace(/_/g, " ")}</td>
                      <td>{ticket._count.messages}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AccountShell>
  );
}

export function SupportTicketDetailPage() {
  const { id = "" } = useParams();
  const { user, csrfToken } = useAuth();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [reply, setReply] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    if (!user || !id) return;
    setError("");
    apiRequest<TicketDetail>(`/support-tickets/${encodeURIComponent(id)}`)
      .then(setTicket)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Support ticket unavailable."));
  }, [user, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket) return;
    setSending(true);
    setNotice("");
    setError("");
    try {
      await apiRequest(`/support-tickets/${ticket.id}/messages`, {
        method: "POST",
        csrfToken,
        body: { body: reply },
      });
      setReply("");
      setNotice("Reply added to your ticket.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not send reply.");
    } finally {
      setSending(false);
    }
  }

  return (
    <AccountShell title={ticket?.ticketNumber ?? "Support ticket"}>
      <Link className="text-link" to="/account/support"><ArrowLeft size={16} aria-hidden="true" /> Back to tickets</Link>
      {error && <ErrorState title="Ticket unavailable" description={error} />}
      {!error && !ticket && <LoadingState label="Loading conversation…" />}
      {ticket && (
        <div className="account-stack">
          <Card className="account-panel">
            <p className="eyebrow">{ticket.category.replace(/_/g, " ")} · {ticket.status.replace(/_/g, " ")}</p>
            <h2>{ticket.subject}</h2>
            {(ticket.orderId || ticket.bookingId) && (
              <p className="sample-note">
                {ticket.orderId ? `Order: ${ticket.orderId}` : ""}
                {ticket.orderId && ticket.bookingId ? " · " : ""}
                {ticket.bookingId ? `Booking: ${ticket.bookingId}` : ""}
              </p>
            )}
          </Card>

          <div className="ticket-thread">
            {ticket.messages.map((msg) => (
              <article key={msg.id} className={msg.senderRole === "STAFF" ? "ticket-message ticket-staff" : "ticket-message"}>
                <p className="eyebrow">
                  {msg.senderRole === "STAFF" ? "THE MEMENTO team" : "You"} ·{" "}
                  {new Date(msg.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </p>
                <p>{msg.body}</p>
              </article>
            ))}
          </div>

          <Card className="account-panel">
            <h3>Add a reply</h3>
            {notice && <Notification>{notice}</Notification>}
            <form className="auth-form" onSubmit={sendReply}>
              <FormField id="ticket-reply-body" label="Message">
                <textarea
                  id="ticket-reply-body"
                  className="ui-input community-textarea"
                  rows={4}
                  required
                  minLength={2}
                  maxLength={2000}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                />
              </FormField>
              <Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send reply"}</Button>
            </form>
          </Card>
        </div>
      )}
    </AccountShell>
  );
}
