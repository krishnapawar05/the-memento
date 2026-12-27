import { useCallback, useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";
import { AccessibleBarChart } from "./admin-overview";
import type { AdminModuleKey } from "./modules-meta";

type AnyRow = Record<string, unknown>;

function CustomersModule() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [q, setQ] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback((query: string) => {
    apiRequest<{ items: AnyRow[] }>(`/admin/customers?q=${encodeURIComponent(query)}`)
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load customers."));
  }, []);
  useEffect(() => { load(""); }, [load]);

  async function toggleActive(id: string, active: boolean) {
    setNotice(""); setError("");
    try {
      await apiRequest(`/admin/customers/${id}`, {
        method: "PATCH",
        csrfToken,
        body: { active: !active, reason: !active ? "Customer reactivated" : "Customer deactivated" },
      });
      setNotice(`Customer ${!active ? "activated" : "deactivated"}.`);
      load(q);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Update failed.");
    }
  }

  return (
    <Card className="account-panel">
      <div className="admin-toolbar">
        <h2>Customers</h2>
        <form className="admin-inline-actions" onSubmit={(e) => { e.preventDefault(); load(q); }}>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" aria-label="Search customers" />
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No customers found" description="Try a different search query." /> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Customers table">
          <table className="audit-table">
            <thead><tr><th>Name</th><th>Email</th><th>Tier</th><th>Coins</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {items.map((u) => (
                <tr key={String(u.id)}>
                  <td>{String(u.displayName)}</td>
                  <td>{String(u.email)}</td>
                  <td>{String(u.loyaltyTier)}</td>
                  <td>{String((u.coinWallet as AnyRow)?.balance ?? 0)}</td>
                  <td>{u.active ? "Active" : "Inactive"}</td>
                  <td><Button type="button" variant="outline" onClick={() => toggleActive(String(u.id), Boolean(u.active))}>{u.active ? "Deactivate" : "Activate"}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function FeedbackModerationModule({ onlyTestimonials = false }: { onlyTestimonials?: boolean }) {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [productReviews, setProductReviews] = useState<AnyRow[]>([]);
  const [serviceReviews, setServiceReviews] = useState<AnyRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [kindFilter, setKindFilter] = useState(onlyTestimonials ? "TESTIMONIAL" : "");
  const [replyById, setReplyById] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (onlyTestimonials) params.set("kind", "TESTIMONIAL");
    else if (kindFilter) params.set("kind", kindFilter);
    apiRequest<{ items: AnyRow[] }>(`/admin/feedback?${params.toString()}`)
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load feedback."));
    if (!onlyTestimonials) {
      apiRequest<{ productReviews: AnyRow[]; serviceReviews: AnyRow[] }>("/admin/reviews")
        .then((res) => {
          setProductReviews(res.productReviews);
          setServiceReviews(res.serviceReviews);
        })
        .catch(() => {});
    }
  }, [onlyTestimonials, statusFilter, kindFilter]);
  useEffect(() => { load(); }, [load]);

  async function moderate(id: string, status: "APPROVED" | "REJECTED" | "HIDDEN") {
    setNotice(""); setError("");
    const customReply = replyById[id]?.trim();
    try {
      await apiRequest(`/admin/feedback/${id}/moderate`, {
        method: "POST",
        csrfToken,
        body: { status, staffResponse: customReply || `Marked ${status} by staff` },
      });
      setNotice(`Submission marked ${status}.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Moderation failed.");
    }
  }

  async function moderateReview(kind: "product" | "service", id: string, decision: "APPROVE" | "REJECT" | "HIDE") {
    setNotice(""); setError("");
    const customReply = replyById[`${kind}:${id}`]?.trim();
    try {
      await apiRequest(`/admin/reviews/${kind}/${id}/moderate`, {
        method: "POST",
        csrfToken,
        body: { decision, ...(customReply ? { staffResponse: customReply } : {}) },
      });
      setNotice(`${kind === "product" ? "Product" : "Service"} review updated (${decision}).`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Review moderation failed.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <div className="admin-toolbar">
          <h2>{onlyTestimonials ? "Testimonials moderation" : "Feedback & reviews moderation"}</h2>
          <div className="admin-inline-actions">
            <select
              aria-label="Filter feedback by status"
              className="ui-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="HIDDEN">Hidden</option>
            </select>
            {!onlyTestimonials && (
              <select
                aria-label="Filter feedback by type"
                className="ui-input"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value)}
              >
                <option value="">All types</option>
                <option value="FEEDBACK">Feedback</option>
                <option value="TESTIMONIAL">Testimonial</option>
                <option value="SUGGESTION">Suggestion</option>
                <option value="COMPLAINT">Complaint</option>
              </select>
            )}
          </div>
        </div>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No submissions yet" description="Customer submissions will appear here." /> : (
          <div className="account-stack">
            {items.map((f) => {
              const id = String(f.id);
              return (
                <Card key={id} className="account-panel">
                  <p className="eyebrow">
                    {String(f.kind)} · {String(f.status)}
                    {f.rating ? ` · ${String(f.rating)}/5` : ""}
                    {f.attribution ? ` · ${String(f.attribution)}` : ""}
                  </p>
                  <h3>{String(f.subject)}</h3>
                  <p>{String(f.message)}</p>
                  <FormField id={`reply-${id}`} label="Official studio response">
                    <Input
                      id={`reply-${id}`}
                      value={replyById[id] ?? String(f.staffResponse ?? "")}
                      onChange={(e) => setReplyById((prev) => ({ ...prev, [id]: e.target.value }))}
                      placeholder="Write a public response or moderation note…"
                    />
                  </FormField>
                  <div className="admin-inline-actions">
                    <Button type="button" variant="outline" onClick={() => moderate(id, "APPROVED")}>Approve</Button>
                    <Button type="button" variant="outline" onClick={() => moderate(id, "HIDDEN")}>Hide</Button>
                    <Button type="button" variant="outline" onClick={() => moderate(id, "REJECTED")}>Reject</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </Card>

      {!onlyTestimonials && (productReviews.length > 0 || serviceReviews.length > 0) && (
        <Card className="account-panel">
          <h3>Product & photography service reviews</h3>
          <div className="account-stack">
            {productReviews.map((r) => {
              const id = String(r.id);
              const key = `product:${id}`;
              const label = r.approvedAt && !r.hidden ? "APPROVED" : r.hidden ? "HIDDEN" : "PENDING";
              return (
                <Card key={key} className="account-panel">
                  <p className="eyebrow">Product · {String((r.product as AnyRow)?.name ?? "")} · {String(r.rating)}/5 · {label}</p>
                  <h4>{String(r.title)}</h4>
                  <p>{String(r.quote)}</p>
                  <div className="admin-inline-actions">
                    <Button type="button" variant="outline" onClick={() => moderateReview("product", id, "APPROVE")}>Approve</Button>
                    <Button type="button" variant="outline" onClick={() => moderateReview("product", id, "HIDE")}>Hide</Button>
                    <Button type="button" variant="outline" onClick={() => moderateReview("product", id, "REJECT")}>Reject</Button>
                  </div>
                </Card>
              );
            })}
            {serviceReviews.map((r) => {
              const id = String(r.id);
              const key = `service:${id}`;
              const label = r.approvedAt && !r.hidden ? "APPROVED" : r.hidden ? "HIDDEN" : "PENDING";
              return (
                <Card key={key} className="account-panel">
                  <p className="eyebrow">Service · {String((r.service as AnyRow)?.title ?? "")} · {String(r.rating)}/5 · {label}</p>
                  <p>{String(r.quote)}</p>
                  <div className="admin-inline-actions">
                    <Button type="button" variant="outline" onClick={() => moderateReview("service", id, "APPROVE")}>Approve</Button>
                    <Button type="button" variant="outline" onClick={() => moderateReview("service", id, "HIDE")}>Hide</Button>
                    <Button type="button" variant="outline" onClick={() => moderateReview("service", id, "REJECT")}>Reject</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

function FaqsManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [category, setCategory] = useState("Orders");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiRequest<{ items: AnyRow[] }>("/admin/faqs").then((r) => setItems(r.items)).catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load FAQs."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function addFaq(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/admin/faqs", {
        method: "POST",
        csrfToken,
        body: { category, question, answer, status: "PUBLISHED", reason: "Added FAQ from Admin Dashboard" },
      });
      setQuestion(""); setAnswer("");
      setNotice("FAQ published and audit-logged.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create FAQ.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Add FAQ</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={addFaq}>
          <FormField id="faq-cat" label="Category"><Input id="faq-cat" required value={category} onChange={(e) => setCategory(e.target.value)} /></FormField>
          <FormField id="faq-q" label="Question"><Input id="faq-q" required minLength={5} value={question} onChange={(e) => setQuestion(e.target.value)} /></FormField>
          <FormField id="faq-a" label="Answer"><Input id="faq-a" required minLength={5} value={answer} onChange={(e) => setAnswer(e.target.value)} /></FormField>
          <Button type="submit">Publish FAQ</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h2>Published & draft FAQs</h2>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No FAQs yet" description="Create your first FAQ above." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="FAQs table">
            <table className="audit-table">
              <thead><tr><th>Category</th><th>Question</th><th>Status</th></tr></thead>
              <tbody>{items.map((f) => <tr key={String(f.id)}><td>{String(f.category)}</td><td>{String(f.question)}</td><td>{String(f.status)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function BannersManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [title, setTitle] = useState("");
  const [headline, setHeadline] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiRequest<{ items: AnyRow[] }>("/admin/banners").then((r) => setItems(r.items)).catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load banners."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function addBanner(e: FormEvent) {
    e.preventDefault();
    try {
      await apiRequest("/admin/banners", {
        method: "POST",
        csrfToken,
        body: { title, headline, placement: "offers", status: "PUBLISHED", reason: "Published banner via Admin" },
      });
      setTitle(""); setHeadline("");
      setNotice("Banner published and audit-logged.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Failed to publish banner.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Create banner</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={addBanner}>
          <FormField id="ban-title" label="Internal title"><Input id="ban-title" required value={title} onChange={(e) => setTitle(e.target.value)} /></FormField>
          <FormField id="ban-head" label="Headline"><Input id="ban-head" required value={headline} onChange={(e) => setHeadline(e.target.value)} /></FormField>
          <Button type="submit">Publish banner</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h2>All banners</h2>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No banners yet" description="Publish your first banner above." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Banners table">
            <table className="audit-table">
              <thead><tr><th>Title</th><th>Headline</th><th>Placement</th><th>Status</th></tr></thead>
              <tbody>{items.map((b) => <tr key={String(b.id)}><td>{String(b.title)}</td><td>{String(b.headline)}</td><td>{String(b.placement)}</td><td>{String(b.status)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function SettingsManager() {
  const { csrfToken } = useAuth();
  const [brandName, setBrandName] = useState("THE MEMENTO");
  const [supportEmail, setSupportEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<AnyRow>("/admin/settings")
      .then((s) => {
        setBrandName(String(s.brandName ?? "THE MEMENTO"));
        setSupportEmail(String(s.supportEmail ?? ""));
        setWhatsappNumber(String(s.whatsappNumber ?? ""));
        setAnnouncement(String(s.announcement ?? ""));
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load settings."));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/admin/settings", {
        method: "PUT",
        csrfToken,
        body: {
          brandName,
          supportEmail: supportEmail.trim() || null,
          whatsappNumber: whatsappNumber.trim() || null,
          announcement: announcement.trim() || null,
          isFixture: false,
          reason: "Updated website settings via Admin Dashboard",
        },
      });
      setNotice("Website settings saved and audit-logged.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Save failed.");
    }
  }

  return (
    <Card className="account-panel">
      <h2>Website settings</h2>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      <form className="admin-form-grid" onSubmit={save}>
        <FormField id="set-brand" label="Brand name"><Input id="set-brand" required value={brandName} onChange={(e) => setBrandName(e.target.value)} /></FormField>
        <FormField id="set-email" label="Support email"><Input id="set-email" type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} /></FormField>
        <FormField id="set-wa" label="WhatsApp number"><Input id="set-wa" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} /></FormField>
        <FormField id="set-ann" label="Announcement bar"><Input id="set-ann" value={announcement} onChange={(e) => setAnnouncement(e.target.value)} /></FormField>
        <Button type="submit">Save settings</Button>
      </form>
      <p className="sample-note">Tax rate and base currency changes are restricted to Super Admin accounts.</p>
    </Card>
  );
}

function AnalyticsModule() {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState<{
    sales: { paidOrders: number; grossRevenueMinor: number; netRevenueMinor: number; refundsMinor: number; averageOrderValueMinor: number; couponDiscountsMinor: number; coinDiscountsMinor: number };
    customerAcquisition: { newCustomers: number; verifiedCustomers: number };
    conversion: { cartsCreated: number; ordersPlaced: number; ordersPaid: number; cartToOrderRatePct: number; orderToPaidRatePct: number };
    coinLiability: { outstandingCoins: number; estimatedLiabilityMinor: number; totalEarned: number; totalRedeemed: number; totalExpired: number; byType: Array<{ type: string; count: number; amount: number }> };
    productPerformance: Array<{ name: string; quantity: number; revenueMinor: number }>;
    bookings: { total: number; byStatus: Array<{ status: string; count: number }> };
    aiUsage: Array<{ status: string; operation: string; count: number }>;
    adminActivity: Array<{ module: string; count: number }>;
  } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (fromDate) qs.set("from", new Date(`${fromDate}T00:00:00.000Z`).toISOString());
    if (toDate) qs.set("to", new Date(`${toDate}T23:59:59.999Z`).toISOString());
    apiRequest<typeof data>(`/admin/analytics/full?${qs.toString()}`)
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load analytics."));
  }, [fromDate, toDate]);

  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState title="Analytics unavailable" description={error} />;
  if (!data) return <LoadingState label="Computing PostgreSQL reports…" />;

  return (
    <div className="account-stack">
      <div className="admin-toolbar">
        <h2>Full platform analytics (no private PII)</h2>
        <div className="admin-inline-actions">
          <Input type="date" aria-label="Analytics start date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <Input type="date" aria-label="Analytics end date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          <Button type="button" variant="outline" onClick={() => { window.location.href = "/api/v1/admin/analytics/export"; }}>Export CSV</Button>
        </div>
      </div>
      <div className="admin-kpi-grid">
        <Card className="admin-kpi-card"><p className="eyebrow">Net paid revenue</p><strong>{formatMoney(data.sales.netRevenueMinor, "INR")}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Avg order value</p><strong>{formatMoney(data.sales.averageOrderValueMinor, "INR")}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Cart → order rate</p><strong>{data.conversion.cartToOrderRatePct}%</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Coin liability</p><strong>{formatMoney(data.coinLiability.estimatedLiabilityMinor, "INR")}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">New customers</p><strong>{data.customerAcquisition.newCustomers}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Verified customers</p><strong>{data.customerAcquisition.verifiedCustomers}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Coupon discounts</p><strong>{formatMoney(data.sales.couponDiscountsMinor, "INR")}</strong></Card>
        <Card className="admin-kpi-card"><p className="eyebrow">Bookings total</p><strong>{data.bookings.total}</strong></Card>
      </div>
      <div className="admin-two-col">
        <AccessibleBarChart title="Top products (actual orders)" rows={data.productPerformance.map((r) => ({ label: r.name, value: r.revenueMinor, display: `${r.quantity} · ${formatMoney(r.revenueMinor, "INR")}` }))} />
        <AccessibleBarChart title="Bookings by status" rows={data.bookings.byStatus.map((r) => ({ label: r.status.replace(/_/g, " "), value: r.count, display: String(r.count) }))} />
        <AccessibleBarChart title="Coin ledger breakdown" rows={data.coinLiability.byType.map((r) => ({ label: r.type.replace(/_/g, " "), value: r.amount, display: `${r.amount} coins (${r.count})` }))} />
        <AccessibleBarChart title="AI generation usage" rows={data.aiUsage.map((r) => ({ label: `${r.operation} · ${r.status}`, value: r.count, display: String(r.count) }))} />
        <AccessibleBarChart title="Admin activity by module" rows={data.adminActivity.map((r) => ({ label: r.module, value: r.count, display: String(r.count) }))} />
      </div>
    </div>
  );
}

function NotificationsManager() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AnyRow[] | null>(null);
  const [deliveries, setDeliveries] = useState<AnyRow[]>([]);
  const [subscribersCount, setSubscribersCount] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    apiRequest<{ items: AnyRow[] }>("/admin/notifications")
      .then((r) => setItems(r.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load notifications."));
    apiRequest<{ items: AnyRow[] }>("/admin/notification-deliveries")
      .then((r) => setDeliveries(r.items))
      .catch(() => {});
    apiRequest<{ totalSubscribed: number }>("/admin/newsletter")
      .then((r) => setSubscribersCount(r.totalSubscribed))
      .catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  async function processQueue() {
    setNotice(""); setError("");
    try {
      const res = await apiRequest<{ processed: number; awaitingCredentials: number }>("/admin/notification-deliveries/process-queue", {
        method: "POST",
        csrfToken,
      });
      setNotice(`Queue checked: ${res.processed} queued item(s), ${res.awaitingCredentials} awaiting provider credentials.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Queue processing failed.");
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await apiRequest("/admin/notifications", {
        method: "POST",
        csrfToken,
        body: { audience: "ALL_STAFF", channel: "IN_APP", title, message, reason: "Posted operational notification" },
      });
      setTitle(""); setMessage("");
      setNotice("Notification saved. Outbound email/WhatsApp sending awaits provider integration.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not publish notification.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Post notification</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={create}>
          <FormField id="notif-title" label="Title"><Input id="notif-title" required value={title} onChange={(e) => setTitle(e.target.value)} /></FormField>
          <FormField id="notif-msg" label="Message"><Input id="notif-msg" required minLength={5} value={message} onChange={(e) => setMessage(e.target.value)} /></FormField>
          <Button type="submit">Publish notice</Button>
        </form>
      </Card>
      <Card className="account-panel">
        <h2>Recent notifications</h2>
        {!items ? <LoadingState /> : items.length === 0 ? <EmptyState title="No notifications yet" description="Posted operational notices appear here." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Notifications table">
            <table className="audit-table">
              <thead><tr><th>Title</th><th>Audience</th><th>Channel</th><th>Status</th></tr></thead>
              <tbody>{items.map((n) => <tr key={String(n.id)}><td>{String(n.title)}</td><td>{String(n.audience)}</td><td>{String(n.channel)}</td><td>{String(n.status)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
      <Card className="account-panel">
        <div className="admin-toolbar">
          <div>
            <h2>Delivery outbox (Email / WhatsApp / In-app)</h2>
            {subscribersCount !== null && <p className="sample-note">Active newsletter subscribers: {subscribersCount}</p>}
          </div>
          <Button type="button" variant="outline" onClick={processQueue}>Check delivery queue</Button>
        </div>
        {deliveries.length === 0 ? <EmptyState title="No queued deliveries" description="Order, booking, refund and campaign alerts appear here." /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Notification delivery outbox">
            <table className="audit-table">
              <thead><tr><th>Template</th><th>Channel</th><th>Status</th><th>Recipient</th></tr></thead>
              <tbody>{deliveries.slice(0, 20).map((d) => <tr key={String(d.id)}><td>{String(d.template)}</td><td>{String(d.channel)}</td><td>{String(d.status)}</td><td>{String(d.recipient)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function AdminCmsModuleView({ moduleKey }: { moduleKey: AdminModuleKey }) {
  const [rows, setRows] = useState<AnyRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (moduleKey === "enquiries") {
      apiRequest<{ items: AnyRow[] }>("/admin/contact-enquiries").then((r) => setRows(r.items)).catch((e) => setError(e instanceof ClientApiError ? e.message : "Failed"));
    } else if (moduleKey === "content") {
      apiRequest<{ items: AnyRow[] }>("/admin/content").then((r) => setRows(r.items)).catch((e) => setError(e instanceof ClientApiError ? e.message : "Failed"));
    }
  }, [moduleKey]);

  if (moduleKey === "customers") return <CustomersModule />;
  if (moduleKey === "feedback") return <FeedbackModerationModule />;
  if (moduleKey === "testimonials") return <FeedbackModerationModule onlyTestimonials />;
  if (moduleKey === "faqs") return <FaqsManager />;
  if (moduleKey === "banners") return <BannersManager />;
  if (moduleKey === "settings") return <SettingsManager />;
  if (moduleKey === "analytics") return <AnalyticsModule />;
  if (moduleKey === "notifications") return <NotificationsManager />;

  if (error) return <ErrorState title="Could not load module" description={error} />;
  if (!rows) return <LoadingState />;
  if (rows.length === 0) return <EmptyState title="No records yet" description="Entries will appear here when added or submitted." />;

  return (
    <Card className="account-panel">
      <div className="table-scroll" tabIndex={0} role="region" aria-label={moduleKey}>
        <table className="audit-table">
          <thead>
            <tr>
              {moduleKey === "enquiries"
                ? <><th>Name</th><th>Email</th><th>Topic</th><th>Status</th></>
                : <><th>Key</th><th>Section</th><th>Heading</th><th>Status</th></>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                {moduleKey === "enquiries"
                  ? <><td>{String(r.name)}</td><td>{String(r.email)}</td><td>{String(r.topic)}</td><td>{String(r.status)}</td></>
                  : <><td>{String(r.key)}</td><td>{String(r.section)}</td><td>{String(r.heading)}</td><td>{String(r.status)}</td></>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
