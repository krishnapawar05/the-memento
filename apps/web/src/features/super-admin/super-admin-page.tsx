import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, LogOut, Menu, RotateCcw, ShieldAlert } from "lucide-react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";
import { formatMoney } from "@/features/shop/api";

type ActivityRow = {
  id: string;
  actorId: string;
  actorName: string;
  sessionId: string;
  ipAddress: string | null;
  action: string;
  module: string;
  entityId: string;
  previousValue: unknown;
  newValue: unknown;
  approvalStatus: string | null;
  reason: string;
  createdAt: string;
};

type AdminUser = {
  id: string;
  email: string;
  displayName: string;
  active: boolean;
  createdAt: string;
  roles: string[];
};

const SECTIONS = [
  { key: "activity", label: "Activity Log" },
  { key: "suspicious", label: "Suspicious Activity" },
  { key: "admins", label: "Admin Accounts" },
  { key: "roles", label: "Roles & Permissions" },
  { key: "security", label: "Security Events" },
  { key: "config", label: "System Configuration" },
] as const;

const REVERSIBLE = new Set(["banners", "faqs", "marketing-offers", "customers", "website-settings"]);

function SuperNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Super Admin navigation" className="admin-sidebar-nav">
      <div className="admin-nav-group">
        <p className="eyebrow admin-nav-group-label">Governance</p>
        <ul>
          {SECTIONS.map((s) => (
            <li key={s.key}>
              <NavLink
                to={s.key === "activity" ? "/super-admin" : `/super-admin/${s.key}`}
                end={s.key === "activity"}
                className="admin-nav-link"
                onClick={onNavigate}
              >
                {s.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
      <div className="admin-nav-group">
        <p className="eyebrow admin-nav-group-label">Operations console</p>
        <ul>
          <li><Link className="admin-nav-link" to="/admin" onClick={onNavigate}>Overview & KPIs</Link></li>
          <li><Link className="admin-nav-link" to="/admin/orders" onClick={onNavigate}>Orders & Payments</Link></li>
          <li><Link className="admin-nav-link" to="/admin/bookings" onClick={onNavigate}>Bookings</Link></li>
          <li><Link className="admin-nav-link" to="/admin/products" onClick={onNavigate}>Products & Categories</Link></li>
          <li><Link className="admin-nav-link" to="/admin/offers" onClick={onNavigate}>Offers & Coins</Link></li>
          <li><Link className="admin-nav-link" to="/admin/studio" onClick={onNavigate}>AI Studio Activity</Link></li>
          <li><Link className="admin-nav-link" to="/admin/analytics" onClick={onNavigate}>Analytics & Reports</Link></li>
        </ul>
      </div>
    </nav>
  );
}

function ActivityPanel() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<ActivityRow[] | null>(null);
  const [modules, setModules] = useState<string[]>([]);
  const [actor, setActor] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<ActivityRow | null>(null);
  const [revReason, setRevReason] = useState("");
  const [revConfirm, setRevConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const pageSize = 25;

  const buildFilterQs = useCallback((includePage = false) => {
    const qs = new URLSearchParams();
    if (actor.trim()) qs.set("actor", actor.trim());
    if (moduleFilter) qs.set("module", moduleFilter);
    if (actionFilter.trim()) qs.set("action", actionFilter.trim());
    if (fromDate) qs.set("from", new Date(`${fromDate}T00:00:00.000Z`).toISOString());
    if (toDate) qs.set("to", new Date(`${toDate}T23:59:59.999Z`).toISOString());
    if (includePage) {
      qs.set("page", String(page));
      qs.set("limit", String(pageSize));
    }
    return qs;
  }, [actor, moduleFilter, actionFilter, fromDate, toDate, page]);

  const load = useCallback(() => {
    const qs = buildFilterQs(true);
    apiRequest<{ total: number; items: ActivityRow[]; modules: string[] }>(`/super-admin/activity/search?${qs}`)
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setModules(res.modules);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load activity log."));
  }, [buildFilterQs]);

  useEffect(() => { load(); }, [load]);

  function exportCsv() {
    window.location.href = `/api/v1/super-admin/activity/export?${buildFilterQs(false)}`;
  }

  async function reverseSelected(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setNotice(""); setError("");
    try {
      await apiRequest(`/super-admin/activity/${selected.id}/reverse`, {
        method: "POST",
        csrfToken,
        body: { reason: revReason, confirm: revConfirm },
      });
      setNotice("Eligible change reversed cleanly as a new append-only audit entry.");
      setSelected(null); setRevReason(""); setRevConfirm(false);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Reversal rejected.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <div className="admin-toolbar">
          <h2>Administrative activity log (append-only)</h2>
          <Button type="button" variant="outline" onClick={exportCsv}>
            <Download size={16} aria-hidden="true" /> Export CSV
          </Button>
        </div>
        <form className="admin-form-grid" onSubmit={(e) => { e.preventDefault(); setPage(1); load(); }}>
          <FormField id="act-actor" label="Search admin name or ID"><Input id="act-actor" value={actor} onChange={(e) => setActor(e.target.value)} /></FormField>
          <FormField id="act-mod" label="Module">
            <select id="act-mod" className="ui-input" value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }}>
              <option value="">All modules</option>
              {modules.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </FormField>
          <FormField id="act-action" label="Action"><Input id="act-action" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="e.g. update" /></FormField>
          <FormField id="act-from" label="From date"><Input id="act-from" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} /></FormField>
          <FormField id="act-to" label="To date"><Input id="act-to" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} /></FormField>
          <Button type="submit" variant="outline">Apply filters</Button>
        </form>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
      </Card>

      <Card className="account-panel">
        {!items ? <LoadingState label="Loading immutable audit history…" /> : items.length === 0 ? (
          <EmptyState title="No matching activity entries" description="Adjust filters or perform an administrative action." />
        ) : (
          <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Admin activity log table">
            <table className="audit-table">
              <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Module</th><th>Reason</th><th>IP</th><th>Inspect</th></tr></thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.createdAt).toLocaleString("en-IN")}</td>
                    <td>{row.actorName}</td>
                    <td>{row.action}</td>
                    <td>{row.module}</td>
                    <td>{row.reason}</td>
                    <td>{row.ipAddress ?? "—"}</td>
                    <td>
                      <Button type="button" variant="outline" onClick={() => { setSelected(row); setRevConfirm(false); setRevReason(""); }}>
                        Diff
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {total > pageSize && (
            <div className="admin-toolbar">
              <span className="sample-note">Page {page} of {Math.max(1, Math.ceil(total / pageSize))} ({total} records)</span>
              <div className="admin-inline-actions">
                <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button type="button" variant="outline" disabled={page * pageSize >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
          </>
        )}
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogPanel title="Audit record inspection" description={selected ? `${selected.action} · ${selected.module} · ${selected.entityId}` : undefined}>
          {selected && (
            <div className="account-stack">
              <p className="sample-note">
                Actor ID: {selected.actorId} · Session: {selected.sessionId} · Approval: {selected.approvalStatus ?? "N/A"}
              </p>
              <div className="admin-two-col">
                <Card className="account-panel">
                  <p className="eyebrow">Previous value</p>
                  <pre className="audit-json">{JSON.stringify(selected.previousValue, null, 2) ?? "null"}</pre>
                </Card>
                <Card className="account-panel">
                  <p className="eyebrow">New value</p>
                  <pre className="audit-json">{JSON.stringify(selected.newValue, null, 2) ?? "null"}</pre>
                </Card>
              </div>
              {REVERSIBLE.has(selected.module) && selected.previousValue !== null && (
                <form className="auth-form" onSubmit={reverseSelected}>
                  <FormField id="rev-reason" label="Reversal reason">
                    <Input id="rev-reason" required minLength={3} value={revReason} onChange={(e) => setRevReason(e.target.value)} />
                  </FormField>
                  <label className="checkbox-row">
                    <input type="checkbox" checked={revConfirm} onChange={(e) => setRevConfirm(e.target.checked)} required />
                    Confirm controlled reversal (creates a new audit entry; original history stays untouched).
                  </label>
                  <Button type="submit" disabled={!revConfirm}>
                    <RotateCcw size={16} aria-hidden="true" /> Reverse eligible change
                  </Button>
                </form>
              )}
            </div>
          )}
        </DialogPanel>
      </Dialog>
    </div>
  );
}

function SuspiciousPanel() {
  const [data, setData] = useState<{
    criteria: { failedAuthThreshold24h: number; mutationBurstThreshold1h: number };
    failedAuthFlags: Array<{ ipAddress: string; eventType: string; count: number }>;
    mutationBurstFlags: Array<{ actorId: string; actorName: string; count: number }>;
    sensitiveActions: Array<{ id: string; actorName: string; action: string; module: string; reason: string; createdAt: string }>;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<typeof data>("/super-admin/suspicious-activity")
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Failed to load alerts."));
  }, []);

  if (error) return <ErrorState title="Notice" description={error} />;
  if (!data) return <LoadingState label="Evaluating deterministic audit rules…" />;

  return (
    <div className="account-stack">
      <Notification>
        <span className="inline-icon-note">
          <ShieldAlert size={16} aria-hidden="true" />
          Rules evaluated against real logs: ≥{data.criteria.failedAuthThreshold24h} failed auth events in 24h or ≥{data.criteria.mutationBurstThreshold1h} mutations in 1h.
        </span>
      </Notification>
      <div className="admin-two-col">
        <Card className="account-panel">
          <h3>Repeated failed sign-ins (24h)</h3>
          {data.failedAuthFlags.length === 0 ? <p className="sample-note">No IPs crossed the threshold.</p> : (
            <ul>{data.failedAuthFlags.map((f, i) => <li key={i}>{f.ipAddress} — {f.eventType} ({f.count}×)</li>)}</ul>
          )}
        </Card>
        <Card className="account-panel">
          <h3>High-volume mutation bursts (1h)</h3>
          {data.mutationBurstFlags.length === 0 ? <p className="sample-note">No actors crossed the threshold.</p> : (
            <ul>{data.mutationBurstFlags.map((b) => <li key={b.actorId}>{b.actorName} ({b.count} changes)</li>)}</ul>
          )}
        </Card>
      </div>
      <Card className="account-panel">
        <h3>Recent sensitive operations (24h)</h3>
        {data.sensitiveActions.length === 0 ? <p className="sample-note">No sensitive operations recorded in the last 24 hours.</p> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Sensitive actions table">
            <table className="audit-table">
              <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Module</th><th>Reason</th></tr></thead>
              <tbody>{data.sensitiveActions.map((s) => <tr key={s.id}><td>{new Date(s.createdAt).toLocaleString("en-IN")}</td><td>{s.actorName}</td><td>{s.action}</td><td>{s.module}</td><td>{s.reason}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function AdminsPanel() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<AdminUser[] | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [historyFor, setHistoryFor] = useState<{ name: string; items: ActivityRow[] } | null>(null);

  async function viewHistory(u: AdminUser) {
    setError("");
    try {
      const res = await apiRequest<{ items: ActivityRow[] }>(`/super-admin/admins/${u.id}/activity`);
      setHistoryFor({ name: u.displayName, items: res.items });
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not load admin activity.");
    }
  }

  const load = useCallback(() => {
    apiRequest<{ items: AdminUser[] }>("/super-admin/admins")
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load admins."));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function createAdmin(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/super-admin/admins", { method: "POST", csrfToken, body: { displayName, email, password, reason } });
      setDisplayName(""); setEmail(""); setPassword(""); setReason("");
      setNotice("Admin account provisioned and audit-logged.");
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create admin.");
    }
  }

  async function toggleActive(u: AdminUser) {
    setNotice(""); setError("");
    try {
      await apiRequest(`/super-admin/admins/${u.id}`, {
        method: "PATCH",
        csrfToken,
        body: { active: !u.active, reason: !u.active ? "Reactivated Admin account" : "Deactivated Admin account" },
      });
      setNotice(`Account ${!u.active ? "reactivated" : "deactivated"} and sessions updated.`);
      load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Action blocked.");
    }
  }

  async function revokeSessions(u: AdminUser) {
    try {
      const res = await apiRequest<{ revokedCount: number }>(`/super-admin/admins/${u.id}/revoke-sessions`, {
        method: "POST",
        csrfToken,
        body: { reason: "Manual session revocation by Super Admin" },
      });
      setNotice(`Revoked ${res.revokedCount} active session(s) for ${u.displayName}.`);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Failed to revoke sessions.");
    }
  }

  return (
    <div className="account-stack">
      <Card className="account-panel">
        <h2>Provision new Admin account</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}
        <form className="admin-form-grid" onSubmit={createAdmin}>
          <FormField id="sa-name" label="Full name"><Input id="sa-name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></FormField>
          <FormField id="sa-email" label="Email"><Input id="sa-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
          <FormField id="sa-pw" label="Initial password"><Input id="sa-pw" type="password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} /></FormField>
          <FormField id="sa-reason" label="Provisioning reason"><Input id="sa-reason" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
          <Button type="submit">Create Admin</Button>
        </form>
      </Card>

      <Card className="account-panel">
        <h2>Staff accounts</h2>
        {!items ? <LoadingState /> : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Staff accounts table">
            <table className="audit-table">
              <thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((u) => {
                  const isSuper = u.roles.includes("SUPER_ADMIN");
                  return (
                    <tr key={u.id}>
                      <td>{u.displayName}</td>
                      <td>{u.email}</td>
                      <td>{u.roles.join(", ")}</td>
                      <td>{u.active ? "Active" : "Inactive"}</td>
                      <td className="admin-inline-actions">
                        <Button type="button" variant="outline" onClick={() => viewHistory(u)}>Activity</Button>
                        {isSuper ? (
                          <span className="sample-note">Protected</span>
                        ) : (
                          <>
                            <Button type="button" variant="outline" onClick={() => toggleActive(u)}>{u.active ? "Deactivate" : "Activate"}</Button>
                            <Button type="button" variant="outline" onClick={() => revokeSessions(u)}>Revoke sessions</Button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={Boolean(historyFor)} onOpenChange={(open) => { if (!open) setHistoryFor(null); }}>
        <DialogPanel title={historyFor ? `Activity for ${historyFor.name}` : "Admin activity"} description="Recent append-only administrative mutations.">
          {historyFor && (historyFor.items.length === 0 ? (
            <EmptyState title="No recorded mutations" description="This account has no activity log entries yet." />
          ) : (
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Per-admin activity history">
              <table className="audit-table">
                <thead><tr><th>When</th><th>Action</th><th>Module</th><th>Reason</th></tr></thead>
                <tbody>
                  {historyFor.items.map((r) => (
                    <tr key={r.id}>
                      <td>{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                      <td>{r.action}</td>
                      <td>{r.module}</td>
                      <td>{r.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </DialogPanel>
      </Dialog>
    </div>
  );
}

function RolesPanel() {
  const { csrfToken } = useAuth();
  const [data, setData] = useState<{
    roles: Array<{ id: string; code: string; permissions: string[] }>;
    adminAssignablePermissions: string[];
    superAdminOnlyPermissions: string[];
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<typeof data>("/super-admin/roles")
      .then((res) => {
        setData(res);
        setSelected(res?.roles.find((r) => r.code === "ADMIN")?.permissions ?? []);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load roles."));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      await apiRequest("/super-admin/roles/ADMIN/permissions", { method: "PUT", csrfToken, body: { permissions: selected, reason } });
      setReason("");
      setNotice("ADMIN permissions updated and audit-logged.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Update failed.");
    }
  }

  if (error && !data) return <ErrorState title="Notice" description={error} />;
  if (!data) return <LoadingState />;

  return (
    <Card className="account-panel">
      <h2>ADMIN role permission matrix</h2>
      <p className="sample-note">Super Admin-only permissions are locked and cannot be escalated to ordinary Admin accounts.</p>
      {error && <Notification tone="error">{error}</Notification>}
      {notice && <Notification>{notice}</Notification>}
      <form className="auth-form" onSubmit={save}>
        <div className="role-perm-grid">
          {data.adminAssignablePermissions.map((code) => (
            <label key={code} className="checkbox-row">
              <input
                type="checkbox"
                checked={selected.includes(code)}
                onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, code] : prev.filter((c) => c !== code))}
              />
              <span>{code}</span>
            </label>
          ))}
        </div>
        <div className="account-panel">
          <p className="eyebrow">Locked (Super Admin only)</p>
          <p className="sample-note">{data.superAdminOnlyPermissions.join(" · ")}</p>
        </div>
        <FormField id="role-reason" label="Change reason"><Input id="role-reason" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
        <Button type="submit">Save ADMIN permissions</Button>
      </form>
    </Card>
  );
}

function SecurityPanel() {
  const [items, setItems] = useState<Array<{ id: string; eventType: string; outcome: string; ipAddress: string | null; createdAt: string }> | null>(null);
  useEffect(() => {
    apiRequest<{ items: NonNullable<typeof items> }>("/super-admin/security-events?limit=50").then((r) => setItems(r.items)).catch(() => {});
  }, []);
  if (!items) return <LoadingState />;
  return (
    <Card className="account-panel">
      <h2>Security events (append-only)</h2>
      {items.length === 0 ? <EmptyState title="No security events yet" description="Authentication and session events appear here." /> : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Security events table">
          <table className="audit-table">
            <thead><tr><th>When</th><th>Event</th><th>Outcome</th><th>IP</th></tr></thead>
            <tbody>{items.map((r) => <tr key={r.id}><td>{new Date(r.createdAt).toLocaleString("en-IN")}</td><td>{r.eventType}</td><td>{r.outcome}</td><td>{r.ipAddress ?? "—"}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function SystemConfigPanel() {
  const [data, setData] = useState<{
    rewardConfig: { coinValueMinor: number; minRedeemCoins: number; maxCoinsPerOrder: number; coinExpiryDays: number; referralEnabled: boolean };
    loyaltyConfig: { bronzeSpendMinor: number; goldSpendMinor: number; heirloomSpendMinor: number; abandonedCartHours: number };
    studioConfig: { maxPerUserDay: number; maxGlobalDay: number; safetyEnabled: boolean };
    integrations: { razorpayConfigured: boolean; codEnabled: boolean; liveAiConfigured: boolean; emailWhatsappConfigured: boolean };
  } | null>(null);
  useEffect(() => {
    apiRequest<typeof data>("/super-admin/system-config").then(setData).catch(() => {});
  }, []);
  if (!data) return <LoadingState />;
  return (
    <div className="admin-two-col">
      <Card className="account-panel">
        <h3>Reward coin economics</h3>
        <p>1 coin = {formatMoney(data.rewardConfig.coinValueMinor, "INR")} · Min: {data.rewardConfig.minRedeemCoins} · Max/order: {data.rewardConfig.maxCoinsPerOrder}</p>
        <p>Expiry: {data.rewardConfig.coinExpiryDays} days · Referrals: {data.rewardConfig.referralEnabled ? "Enabled" : "Paused"}</p>
      </Card>
      <Card className="account-panel">
        <h3>Loyalty & retention</h3>
        <p>Bronze: {formatMoney(data.loyaltyConfig.bronzeSpendMinor, "INR")} · Gold: {formatMoney(data.loyaltyConfig.goldSpendMinor, "INR")} · Heirloom: {formatMoney(data.loyaltyConfig.heirloomSpendMinor, "INR")}</p>
        <p>Abandoned-cart threshold: {data.loyaltyConfig.abandonedCartHours}h</p>
      </Card>
      <Card className="account-panel">
        <h3>AI Product Studio limits</h3>
        <p>Per-user/day: {data.studioConfig.maxPerUserDay} · Global/day: {data.studioConfig.maxGlobalDay}</p>
        <p>Safety filter: {data.studioConfig.safetyEnabled ? "Enabled" : "Disabled"}</p>
      </Card>
      <Card className="account-panel">
        <h3>External integrations status</h3>
        <p>Razorpay: {data.integrations.razorpayConfigured ? "Configured" : "Pending credentials"} · COD: {data.integrations.codEnabled ? "Enabled" : "Disabled"}</p>
        <p>Live AI provider: {data.integrations.liveAiConfigured ? "Configured" : "Pending credentials"} · Email/WhatsApp: Pending credentials</p>
      </Card>
    </div>
  );
}

export function SuperAdminDashboardPage() {
  const { section = "activity" } = useParams();
  const { loading, user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const active = SECTIONS.find((s) => s.key === section) ?? SECTIONS[0]!;
  useEffect(() => {
    document.title = `${active.label} | Super Admin | THE MEMENTO`;
  }, [active.label]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking governance access…" /></div>;
  if (!user || !user.roles.includes("SUPER_ADMIN")) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="Super Admin portal" />
        <section className="account-gate">
          <p className="eyebrow">Restricted</p>
          <h1>Super Admin sign-in required.</h1>
          <p>This governance portal is reserved exclusively for Super Admin accounts.</p>
          <Button asChild><Link to="/super-admin/login">Super Admin sign in</Link></Button>
        </section>
      </div>
    );
  }

  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Super Admin sidebar">
        <div className="admin-sidebar-brand">
          <p className="eyebrow">Governance</p>
          <strong>THE MEMENTO</strong>
        </div>
        <SuperNav />
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" className="admin-mobile-trigger" aria-label="Open Super Admin menu">
                  <Menu size={18} aria-hidden="true" /> Menu
                </Button>
              </DialogTrigger>
              <DialogPanel title="Super Admin" drawer>
                <SuperNav onNavigate={() => setDrawerOpen(false)} />
              </DialogPanel>
            </Dialog>
            <div className="admin-topbar-title">
              <p className="eyebrow">Super Admin</p>
              <h1>{active.label}</h1>
            </div>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-actor-label">{user.displayName} (SUPER_ADMIN)</span>
            <Button type="button" variant="outline" onClick={async () => { await logout(); navigate("/super-admin/login", { replace: true }); }}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </Button>
          </div>
        </header>
        <div className="admin-content">
          {active.key === "activity" && <ActivityPanel />}
          {active.key === "suspicious" && <SuspiciousPanel />}
          {active.key === "admins" && <AdminsPanel />}
          {active.key === "roles" && <RolesPanel />}
          {active.key === "security" && <SecurityPanel />}
          {active.key === "config" && <SystemConfigPanel />}
        </div>
      </div>
    </div>
  );
}
