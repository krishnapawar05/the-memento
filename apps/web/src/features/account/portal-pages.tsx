import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { apiRequest, ClientApiError } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

type AdminOverview = {
  actor: { id: string; displayName: string; roles: string[]; permissions: string[] };
  counts: { services: number; publishedServices: number; albums: number };
};

type ActivityRow = {
  id: string;
  actorName: string;
  action: string;
  module: string;
  entityId: string;
  reason: string;
  ipAddress: string | null;
  createdAt: string;
};

type SecurityRow = {
  id: string;
  eventType: string;
  outcome: string;
  ipAddress: string | null;
  createdAt: string;
};

export function AdminPortalPage() {
  const { loading, user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Admin portal | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest<AdminOverview>("/admin/overview")
      .then(setData)
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Access denied."));
  }, [user]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking staff access…" /></div>;
  if (!user || (!user.roles.includes("ADMIN") && !user.roles.includes("SUPER_ADMIN"))) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="Admin portal" />
        <section className="account-gate">
          <p className="eyebrow">Restricted</p>
          <h1>Admin sign-in required.</h1>
          <p>Sign in with an authorised Admin or Super Admin account to access operations.</p>
          <Button asChild><Link to="/admin/login">Admin sign in</Link></Button>
        </section>
      </div>
    );
  }

  return (
    <div className="shell account-page">
      <Breadcrumbs current="Admin portal" />
      <header className="account-header">
        <div>
          <p className="eyebrow">Operations portal</p>
          <h1>Admin workspace</h1>
        </div>
        <Button type="button" variant="outline" onClick={async () => { await logout(); navigate("/admin/login", { replace: true }); }}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </Button>
      </header>
      {error && <ErrorState title="Access denied" description={error} />}
      {!data && !error && <LoadingState label="Loading workspace…" />}
      {data && (
        <div className="account-stack">
          <div className="account-summary-grid">
            <Card className="account-panel"><p className="eyebrow">Signed in</p><h2>{data.actor.displayName}</h2><p>{data.actor.roles.join(", ")}</p></Card>
            <Card className="account-panel"><p className="eyebrow">Photography services</p><h2>{data.counts.services}</h2><p>{data.counts.publishedServices} published</p></Card>
            <Card className="account-panel"><p className="eyebrow">Gallery albums</p><h2>{data.counts.albums}</h2><p>Operational management screens arrive in later phases.</p></Card>
          </div>
          <Card className="account-panel">
            <h2>Active permissions</h2>
            <p className="account-muted">{data.actor.permissions.join(" · ")}</p>
          </Card>
        </div>
      )}
    </div>
  );
}

export function SuperAdminPortalPage() {
  const { loading, user, logout } = useAuth();
  const navigate = useNavigate();
  const [activity, setActivity] = useState<ActivityRow[] | null>(null);
  const [security, setSecurity] = useState<SecurityRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Super Admin portal | THE MEMENTO";
  }, []);

  useEffect(() => {
    if (!user || !user.roles.includes("SUPER_ADMIN")) return;
    Promise.all([
      apiRequest<{ items: ActivityRow[] }>("/super-admin/activity?limit=10"),
      apiRequest<{ items: SecurityRow[] }>("/super-admin/security-events?limit=10"),
    ])
      .then(([act, sec]) => {
        setActivity(act.items);
        setSecurity(sec.items);
      })
      .catch((err) => setError(err instanceof ClientApiError ? err.message : "Could not load audit records."));
  }, [user]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking governance access…" /></div>;
  if (!user || !user.roles.includes("SUPER_ADMIN")) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="Super Admin portal" />
        <section className="account-gate">
          <p className="eyebrow">Restricted</p>
          <h1>Super Admin sign-in required.</h1>
          <p>This governance portal is reserved for authorised Super Admin accounts.</p>
          <Button asChild><Link to="/super-admin/login">Super Admin sign in</Link></Button>
        </section>
      </div>
    );
  }

  return (
    <div className="shell account-page">
      <Breadcrumbs current="Super Admin portal" />
      <header className="account-header">
        <div>
          <p className="eyebrow">Governance portal</p>
          <h1>Super Admin audit & access</h1>
        </div>
        <Button type="button" variant="outline" onClick={async () => { await logout(); navigate("/super-admin/login", { replace: true }); }}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </Button>
      </header>
      {error && <ErrorState title="Audit load failed" description={error} />}
      <div className="account-stack">
        <Card className="account-panel">
          <h2>Recent administrative activity (append-only)</h2>
          {activity === null ? (
            <LoadingState label="Loading activity…" />
          ) : activity.length === 0 ? (
            <EmptyState title="No administrative mutations yet" description="Admin creates, updates and archives will appear here." />
          ) : (
            <div className="table-scroll" role="region" aria-label="Administrative activity table" tabIndex={0}>
              <table className="audit-table">
                <thead><tr><th>Actor</th><th>Action</th><th>Module</th><th>Reason</th><th>IP</th><th>When</th></tr></thead>
                <tbody>
                  {activity.map((row) => (
                    <tr key={row.id}>
                      <td>{row.actorName}</td>
                      <td>{row.action}</td>
                      <td>{row.module}</td>
                      <td>{row.reason}</td>
                      <td>{row.ipAddress ?? "—"}</td>
                      <td>{new Date(row.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="account-panel">
          <h2>Recent security events (append-only)</h2>
          {security === null ? (
            <LoadingState label="Loading security events…" />
          ) : security.length === 0 ? (
            <EmptyState title="No security events yet" description="Sign-in, verification and access events will appear here." />
          ) : (
            <div className="table-scroll" role="region" aria-label="Security events table" tabIndex={0}>
              <table className="audit-table">
                <thead><tr><th>Event</th><th>Outcome</th><th>IP</th><th>When</th></tr></thead>
                <tbody>
                  {security.map((row) => (
                    <tr key={row.id}>
                      <td>{row.eventType}</td>
                      <td>{row.outcome}</td>
                      <td>{row.ipAddress ?? "—"}</td>
                      <td>{new Date(row.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
