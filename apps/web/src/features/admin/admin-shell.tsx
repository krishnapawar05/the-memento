import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, Shield } from "lucide-react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { Breadcrumbs } from "@/components/shared/presentation";
import { LoadingState } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/features/auth/auth-context";
import { ADMIN_GROUPS, ADMIN_MODULES, findModule, type AdminModuleKey } from "./modules-meta";
import { AdminOverviewPanel } from "./admin-overview";
import { AdminModuleView } from "./admin-modules";

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin modules" className="admin-sidebar-nav">
      {ADMIN_GROUPS.map((group) => (
        <div key={group} className="admin-nav-group">
          <p className="eyebrow admin-nav-group-label">{group}</p>
          <ul>
            {ADMIN_MODULES.filter((m) => m.group === group).map((mod) => (
              <li key={mod.key}>
                <NavLink
                  to={mod.key === "overview" ? "/admin" : `/admin/${mod.key}`}
                  end={mod.key === "overview"}
                  className="admin-nav-link"
                  onClick={onNavigate}
                >
                  {mod.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminDashboardPage() {
  const { module: moduleParam } = useParams();
  const active = findModule(moduleParam);
  const { loading, user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    document.title = `${active.label} | Admin | THE MEMENTO`;
  }, [active.label]);

  if (loading) {
    return <div className="shell account-page"><LoadingState label="Checking staff access…" /></div>;
  }

  if (!user || (!user.roles.includes("ADMIN") && !user.roles.includes("SUPER_ADMIN"))) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current="Admin dashboard" />
        <section className="account-gate">
          <p className="eyebrow">Restricted</p>
          <h1>Admin sign-in required.</h1>
          <p>Sign in with an authorised Admin or Super Admin account to access operations.</p>
          <Button asChild><Link to="/admin/login">Admin sign in</Link></Button>
        </section>
      </div>
    );
  }

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Administration sidebar">
        <div className="admin-sidebar-brand">
          <p className="eyebrow">Operations</p>
          <strong>THE MEMENTO</strong>
        </div>
        <SidebarNav />
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" className="admin-mobile-trigger" aria-label="Open admin menu">
                  <Menu size={18} aria-hidden="true" /> Menu
                </Button>
              </DialogTrigger>
              <DialogPanel title="Admin modules" drawer>
                <SidebarNav onNavigate={() => setDrawerOpen(false)} />
              </DialogPanel>
            </Dialog>
            <div className="admin-topbar-title">
              <p className="eyebrow">{active.group}</p>
              <h1>{active.label}</h1>
            </div>
          </div>

          <div className="admin-topbar-actions">
            <Button asChild variant="outline">
              <Link to="/admin/notifications" aria-label="Notifications"><Bell size={16} aria-hidden="true" /></Link>
            </Button>
            {user.roles.includes("SUPER_ADMIN") && (
              <Button asChild variant="outline">
                <Link to="/super-admin"><Shield size={16} aria-hidden="true" /> Audit</Link>
              </Button>
            )}
            <span className="admin-actor-label">
              {user.displayName} (
              {user.roles.includes("SUPER_ADMIN") ? "SUPER_ADMIN" : user.roles.includes("ADMIN") ? "ADMIN" : user.roles[0]}
              )
            </span>
            <Button type="button" variant="outline" onClick={handleLogout}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </Button>
          </div>
        </header>

        <div className="admin-content">
          <p className="admin-breadcrumb">
            <Link to="/admin">Admin</Link> / <span>{active.label}</span>
          </p>
          <p className="admin-module-desc">{active.description}</p>
          {active.key === "overview" ? (
            <AdminOverviewPanel />
          ) : (
            <AdminModuleView moduleKey={active.key as Exclude<AdminModuleKey, "overview">} />
          )}
        </div>
      </div>
    </div>
  );
}
