import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/shared/feedback";
import { Card } from "@/components/shared/presentation";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { formatMoney } from "@/features/shop/api";

type DashboardSummary = {
  metrics: {
    totalCustomers: number;
    totalOrders: number;
    totalRevenueMinor: number;
    pendingOrders: number;
    completedOrders: number;
    totalBookings: number;
    pendingBookings: number;
    totalProducts: number;
    lowStockProducts: number;
    activeOffers: number;
    coinsIssued: number;
    coinsRedeemed: number;
    aiGenerations: number;
    customerFeedback: number;
    paymentReports: {
      capturedCount: number;
      capturedTotalMinor: number;
      refundCount: number;
      refundTotalMinor: number;
    };
  };
};

type AnalyticsData = {
  ordersByStatus: Array<{ status: string; count: number; totalMinor: number }>;
  bookingsByStatus: Array<{ status: string; count: number }>;
  topProducts: Array<{ name: string; quantity: number; revenueMinor: number }>;
  feedbackByStatus: Array<{ status: string; count: number }>;
  coinsByType: Array<{ type: string; count: number; amount: number }>;
};

export function AccessibleBarChart({ title, rows }: { title: string; rows: Array<{ label: string; value: number; display: string }> }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="account-panel admin-chart-card">
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p className="sample-note">No database records available yet.</p>
      ) : (
        <div className="admin-bar-list" role="img" aria-label={title}>
          {rows.map((row) => (
            <div key={row.label} className="admin-bar-row">
              <div className="admin-bar-meta">
                <span>{row.label}</span>
                <strong>{row.display}</strong>
              </div>
              <div className="admin-bar-track">
                <div className="admin-bar-fill" style={{ width: `${Math.max(2, Math.round((row.value / max) * 100))}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function AdminOverviewPanel() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiRequest<DashboardSummary>("/admin/dashboard/summary"),
      apiRequest<AnalyticsData>("/admin/analytics/summary").catch(() => null),
    ])
      .then(([sum, ana]) => {
        setSummary(sum);
        setAnalytics(ana);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load dashboard metrics."));
  }, []);

  if (error) return <ErrorState title="Metrics unavailable" description={error} />;
  if (!summary) return <LoadingState label="Aggregating live database metrics…" />;

  const m = summary.metrics;
  const kpis = [
    { label: "Total customers", value: String(m.totalCustomers), to: "/admin/customers" },
    { label: "Total orders", value: String(m.totalOrders), to: "/admin/orders" },
    { label: "Total revenue (paid)", value: formatMoney(m.totalRevenueMinor, "INR"), to: "/admin/payments" },
    { label: "Pending orders", value: String(m.pendingOrders), to: "/admin/orders" },
    { label: "Completed orders", value: String(m.completedOrders), to: "/admin/orders" },
    { label: "Photography bookings", value: String(m.totalBookings), to: "/admin/bookings" },
    { label: "Pending bookings", value: String(m.pendingBookings), to: "/admin/bookings" },
    { label: "Total products", value: String(m.totalProducts), to: "/admin/products" },
    { label: "Low-stock variants", value: String(m.lowStockProducts), to: "/admin/products" },
    { label: "Active offers", value: String(m.activeOffers), to: "/admin/offers" },
    { label: "Coins issued", value: String(m.coinsIssued), to: "/admin/coins" },
    { label: "Coins redeemed", value: String(m.coinsRedeemed), to: "/admin/coins" },
    { label: "AI generations", value: String(m.aiGenerations), to: "/admin/studio" },
    { label: "Customer feedback", value: String(m.customerFeedback), to: "/admin/feedback" },
    { label: "Captured payments", value: `${m.paymentReports.capturedCount} (${formatMoney(m.paymentReports.capturedTotalMinor, "INR")})`, to: "/admin/payments" },
    { label: "Refunds recorded", value: `${m.paymentReports.refundCount} (${formatMoney(m.paymentReports.refundTotalMinor, "INR")})`, to: "/admin/refunds" },
  ];

  return (
    <div className="account-stack">
      <div className="admin-kpi-grid">
        {kpis.map((item) => (
          <Link key={item.label} to={item.to} className="admin-kpi-card" style={{ textDecoration: "none", color: "inherit" }}>
            <Card className="admin-kpi-card">
              <p className="eyebrow">{item.label}</p>
              <strong>{item.value}</strong>
            </Card>
          </Link>
        ))}
      </div>

      {analytics && (
        <div className="admin-two-col">
          <AccessibleBarChart
            title="Orders by status"
            rows={analytics.ordersByStatus.map((r) => ({ label: r.status.replace(/_/g, " "), value: r.count, display: `${r.count} · ${formatMoney(r.totalMinor, "INR")}` }))}
          />
          <AccessibleBarChart
            title="Top products (actual orders)"
            rows={analytics.topProducts.map((r) => ({ label: r.name, value: r.revenueMinor, display: `${r.quantity} sold · ${formatMoney(r.revenueMinor, "INR")}` }))}
          />
          <AccessibleBarChart
            title="Photography bookings by status"
            rows={analytics.bookingsByStatus.map((r) => ({ label: r.status.replace(/_/g, " "), value: r.count, display: String(r.count) }))}
          />
          <AccessibleBarChart
            title="Customer feedback by status"
            rows={analytics.feedbackByStatus.map((r) => ({ label: r.status.replace(/_/g, " "), value: r.count, display: String(r.count) }))}
          />
        </div>
      )}
    </div>
  );
}
