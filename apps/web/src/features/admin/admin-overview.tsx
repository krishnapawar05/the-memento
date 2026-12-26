import { useEffect, useState } from "react";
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
    { label: "Total customers", value: String(m.totalCustomers) },
    { label: "Total orders", value: String(m.totalOrders) },
    { label: "Total revenue (paid)", value: formatMoney(m.totalRevenueMinor, "INR") },
    { label: "Pending orders", value: String(m.pendingOrders) },
    { label: "Completed orders", value: String(m.completedOrders) },
    { label: "Photography bookings", value: String(m.totalBookings) },
    { label: "Pending bookings", value: String(m.pendingBookings) },
    { label: "Total products", value: String(m.totalProducts) },
    { label: "Low-stock variants", value: String(m.lowStockProducts) },
    { label: "Active offers", value: String(m.activeOffers) },
    { label: "Coins issued", value: String(m.coinsIssued) },
    { label: "Coins redeemed", value: String(m.coinsRedeemed) },
    { label: "AI generations", value: String(m.aiGenerations) },
    { label: "Customer feedback", value: String(m.customerFeedback) },
    { label: "Captured payments", value: `${m.paymentReports.capturedCount} (${formatMoney(m.paymentReports.capturedTotalMinor, "INR")})` },
    { label: "Refunds recorded", value: `${m.paymentReports.refundCount} (${formatMoney(m.paymentReports.refundTotalMinor, "INR")})` },
  ];

  return (
    <div className="account-stack">
      <div className="admin-kpi-grid">
        {kpis.map((item) => (
          <Card key={item.label} className="admin-kpi-card">
            <p className="eyebrow">{item.label}</p>
            <strong>{item.value}</strong>
          </Card>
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
        </div>
      )}
    </div>
  );
}
