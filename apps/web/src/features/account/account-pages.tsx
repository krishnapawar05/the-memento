import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState, Notification } from "@/components/shared/feedback";
import { Breadcrumbs, Card } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogPanel, DialogTrigger } from "@/components/ui/dialog";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError, type AccountProfile, type CustomerAddress } from "@/features/auth/api";
import { useAuth } from "@/features/auth/auth-context";

const accountNav = [
  { label: "Overview", to: "/account", end: true },
  { label: "Profile & security", to: "/account/profile", end: false },
  { label: "Addresses", to: "/account/addresses", end: false },
  { label: "Settings", to: "/account/settings", end: false },
  { label: "My Orders", to: "/account/orders", end: false },
  { label: "My Bookings", to: "/account/bookings", end: false },
  { label: "My Gallery", to: "/account/gallery", end: false },
  { label: "My Coins", to: "/account/coins", end: false },
  { label: "Referrals & loyalty", to: "/account/referrals", end: false },
  { label: "Wishlist", to: "/account/wishlist", end: false },
  { label: "Support", to: "/account/support", end: false },
] as const;

export function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  const { loading, user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = title + " | THE MEMENTO";
  }, [title]);

  if (loading) return <div className="shell account-page"><LoadingState label="Checking your session…" /></div>;

  if (!user) {
    return (
      <div className="shell account-page">
        <Breadcrumbs current={title} />
        <section className="account-gate">
          <p className="eyebrow">Sign in required</p>
          <h1>Your account awaits.</h1>
          <p>Sign in to view your profile, manage saved addresses and update preferences.</p>
          <div className="photo-actions">
            <Button asChild><Link to="/login">Sign in</Link></Button>
            <Button asChild variant="outline"><Link to="/register">Create account</Link></Button>
          </div>
        </section>
      </div>
    );
  }

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <div className="shell account-page">
      <Breadcrumbs current={title} />
      <header className="account-header">
        <div>
          <p className="eyebrow">My account</p>
          <h1>{title}</h1>
        </div>
        <Button type="button" variant="outline" onClick={handleLogout}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </Button>
      </header>
      {!user.emailVerifiedAt && (
        <Notification>
          Your email address is not yet verified. <Link className="text-link" to="/verify-email">Verify email</Link>
        </Notification>
      )}
      <div className="account-grid">
        <nav className="account-nav" aria-label="Account navigation">
          <ul>
            {accountNav.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className="account-nav-link">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="account-content">{children}</div>
      </div>
    </div>
  );
}

export function AccountOverviewPage() {
  const { user } = useAuth();
  return (
    <AccountShell title="Account overview">
      <div className="account-summary-grid">
        <Card className="account-panel">
          <p className="eyebrow">Member</p>
          <h2>{user?.displayName}</h2>
          <p>{user?.email}</p>
          <p className="sample-note">
            Email status: {user?.emailVerifiedAt ? "Verified" : "Pending verification"}
          </p>
        </Card>
        <Card className="account-panel">
          <p className="eyebrow">Access</p>
          <h2>Roles</h2>
          <p>{user?.roles.join(", ")}</p>
          {user?.roles.includes("SUPER_ADMIN") && (
            <Link className="text-link" to="/super-admin">Open Super Admin portal</Link>
          )}
          {(user?.roles.includes("ADMIN") || user?.roles.includes("SUPER_ADMIN")) && (
            <Link className="text-link" to="/admin">Open Admin portal</Link>
          )}
        </Card>
      </div>
      <div className="account-quick-links">
        <Link className="account-tile" to="/account/profile"><h3>Profile & security</h3><p>Update your name, phone and password.</p></Link>
        <Link className="account-tile" to="/account/addresses"><h3>Addresses</h3><p>Manage delivery addresses and defaults.</p></Link>
        <Link className="account-tile" to="/account/settings"><h3>Preferences</h3><p>Email and WhatsApp notification settings.</p></Link>
      </div>
    </AccountShell>
  );
}

export function AccountProfilePage() {
  const { csrfToken, updateUser, refresh } = useAuth();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");

  useEffect(() => {
    apiRequest<AccountProfile>("/me")
      .then((data) => {
        setProfile(data);
        setDisplayName(data.displayName);
        setPhone(data.phone ?? "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load profile."));
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      const updated = await apiRequest<AccountProfile>("/me", {
        method: "PATCH",
        csrfToken,
        body: { displayName, phone: phone.trim() ? phone.trim() : null },
      });
      setProfile((prev) => (prev ? { ...prev, ...updated } : updated));
      updateUser({ displayName: updated.displayName, phone: updated.phone });
      setMessage("Profile saved.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update profile.");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPwMessage("");
    setPwError("");
    try {
      const res = await apiRequest<{ message: string }>("/me/password", {
        method: "POST",
        csrfToken,
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setPwMessage(res.message);
      await refresh();
    } catch (err) {
      setPwError(err instanceof ClientApiError ? err.message : "Could not update password.");
    }
  }

  return (
    <AccountShell title="Profile & security">
      {!profile && !error ? (
        <LoadingState label="Loading profile…" />
      ) : (
        <div className="account-stack">
          <Card className="account-panel">
            <h2>Personal details</h2>
            {error && <Notification tone="error">{error}</Notification>}
            {message && <Notification>{message}</Notification>}
            <form className="auth-form" onSubmit={saveProfile}>
              <FormField id="profile-email" label="Email address" hint="Email changes require future verification support.">
                <Input id="profile-email" value={profile?.email ?? ""} readOnly />
              </FormField>
              <FormField id="profile-name" label="Full name">
                <Input id="profile-name" value={displayName} minLength={2} maxLength={120} onChange={(e) => setDisplayName(e.target.value)} required />
              </FormField>
              <FormField id="profile-phone" label="Phone number" hint="Optional. Digits, spaces, hyphens or leading +.">
                <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
              </FormField>
              <Button type="submit">Save profile</Button>
            </form>
          </Card>

          <Card className="account-panel">
            <h2>Change password</h2>
            <p className="account-muted">Updating your password signs out any other active sessions.</p>
            {pwError && <Notification tone="error">{pwError}</Notification>}
            {pwMessage && <Notification>{pwMessage}</Notification>}
            <form className="auth-form" onSubmit={changePassword}>
              <FormField id="pw-current" label="Current password">
                <Input id="pw-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </FormField>
              <FormField id="pw-new" label="New password" hint="At least 10 characters with upper, lower and number.">
                <Input id="pw-new" type="password" autoComplete="new-password" minLength={10} maxLength={128} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              </FormField>
              <Button type="submit" variant="outline">Update password</Button>
            </form>
          </Card>
        </div>
      )}
    </AccountShell>
  );
}

const emptyAddressForm = {
  label: "Home",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "IN",
  isDefault: false,
};

export function AccountAddressesPage() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<CustomerAddress[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState(emptyAddressForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: CustomerAddress[] }>("/me/addresses");
      setItems(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load addresses.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(address: CustomerAddress) {
    setEditingId(address.id);
    setForm({
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? "",
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      isDefault: address.isDefault,
    });
    setShowForm(true);
  }

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const payload = { ...form, line2: form.line2.trim() ? form.line2.trim() : null };
    try {
      if (editingId) {
        await apiRequest("/me/addresses/" + editingId, { method: "PATCH", csrfToken, body: payload });
        setNotice("Address updated.");
      } else {
        await apiRequest("/me/addresses", { method: "POST", csrfToken, body: payload });
        setNotice("Address added.");
      }
      setForm(emptyAddressForm);
      setEditingId(null);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not save address.");
    }
  }

  async function removeAddress(id: string) {
    setError("");
    setNotice("");
    try {
      await apiRequest("/me/addresses/" + id, { method: "DELETE", csrfToken });
      setNotice("Address removed.");
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not remove address.");
    }
  }

  async function setDefault(id: string) {
    setError("");
    setNotice("");
    try {
      await apiRequest("/me/addresses/" + id, { method: "PATCH", csrfToken, body: { isDefault: true } });
      setNotice("Default address updated.");
      await load();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update default address.");
    }
  }

  return (
    <AccountShell title="Addresses">
      <div className="account-stack">
        <div className="account-toolbar">
          <p className="account-muted">Save delivery addresses for upcoming personalised orders.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingId(null);
              setForm(emptyAddressForm);
              setShowForm((prev) => !prev);
            }}
          >
            <Plus size={16} aria-hidden="true" /> {showForm && !editingId ? "Cancel" : "Add address"}
          </Button>
        </div>

        {error && <Notification tone="error">{error}</Notification>}
        {notice && <Notification>{notice}</Notification>}

        {showForm && (
          <Card className="account-panel">
            <h2>{editingId ? "Edit address" : "New address"}</h2>
            <form className="auth-form address-form-grid" onSubmit={saveAddress}>
              <FormField id="addr-label" label="Label"><Input id="addr-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required /></FormField>
              <FormField id="addr-recipient" label="Recipient name"><Input id="addr-recipient" value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} required /></FormField>
              <FormField id="addr-phone" label="Phone"><Input id="addr-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></FormField>
              <FormField id="addr-line1" label="Address line 1"><Input id="addr-line1" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} required /></FormField>
              <FormField id="addr-line2" label="Address line 2 (optional)"><Input id="addr-line2" value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} /></FormField>
              <FormField id="addr-city" label="City"><Input id="addr-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></FormField>
              <FormField id="addr-state" label="State / Province"><Input id="addr-state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required /></FormField>
              <FormField id="addr-postal" label="Postal code"><Input id="addr-postal" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} required /></FormField>
              <FormField id="addr-country" label="Country code"><Input id="addr-country" maxLength={2} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })} required /></FormField>
              <label className="checkbox-row">
                <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />
                Set as default address
              </label>
              <div className="photo-actions">
                <Button type="submit">{editingId ? "Update address" : "Save address"}</Button>
                <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</Button>
              </div>
            </form>
          </Card>
        )}

        {items === null ? (
          error ? <ErrorState title="Addresses unavailable" description={error} /> : <LoadingState label="Loading addresses…" />
        ) : items.length === 0 ? (
          <EmptyState title="No saved addresses" description="Add a delivery address to prepare for checkout." />
        ) : (
          <div className="account-summary-grid">
            {items.map((address) => (
              <Card key={address.id} className="account-panel">
                <p className="eyebrow">{address.label}{address.isDefault ? " · Default" : ""}</p>
                <h3>{address.recipientName}</h3>
                <p>{address.line1}{address.line2 ? ", " + address.line2 : ""}</p>
                <p>{address.city}, {address.state} {address.postalCode}, {address.country}</p>
                <p>{address.phone}</p>
                <div className="photo-actions">
                  <Button type="button" variant="outline" onClick={() => startEdit(address)}>Edit</Button>
                  {!address.isDefault && (
                    <Button type="button" variant="outline" onClick={() => setDefault(address.id)}>Make default</Button>
                  )}
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button type="button" variant="outline" aria-label={"Delete " + address.label}>
                        <Trash2 size={16} aria-hidden="true" /> Remove
                      </Button>
                    </DialogTrigger>
                    <DialogPanel title="Remove address?" description={`Delete "${address.label}" from your account?`}>
                      <div className="photo-actions">
                        <DialogClose asChild>
                          <Button type="button" onClick={() => removeAddress(address.id)}>Confirm remove</Button>
                        </DialogClose>
                        <DialogClose asChild>
                          <Button type="button" variant="outline">Cancel</Button>
                        </DialogClose>
                      </div>
                    </DialogPanel>
                  </Dialog>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AccountShell>
  );
}

export function AccountSettingsPage() {
  const { csrfToken, updateUser } = useAuth();
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest<AccountProfile>("/me")
      .then((data) => {
        setProfile(data);
        setMarketingOptIn(data.marketingOptIn);
        setWhatsappOptIn(data.whatsappOptIn);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load settings."));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      const updated = await apiRequest<AccountProfile>("/me", {
        method: "PATCH",
        csrfToken,
        body: { marketingOptIn, whatsappOptIn },
      });
      updateUser({ marketingOptIn: updated.marketingOptIn, whatsappOptIn: updated.whatsappOptIn });
      setMessage("Preferences updated. Email and WhatsApp sending awaits provider setup.");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update preferences.");
    }
  }

  return (
    <AccountShell title="Account settings">
      <Card className="account-panel">
        <h2>Communication preferences</h2>
        {error && <Notification tone="error">{error}</Notification>}
        {message && <Notification>{message}</Notification>}
        <form className="auth-form" onSubmit={save}>
          <label className="checkbox-row">
            <input type="checkbox" checked={marketingOptIn} onChange={(e) => setMarketingOptIn(e.target.checked)} />
            Receive seasonal studio offers by email once connected
          </label>
          <label className="checkbox-row">
            <input type="checkbox" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} />
            Receive order and booking updates on WhatsApp once connected
          </label>
          <Button type="submit">Save preferences</Button>
        </form>
        {profile && (
          <p className="sample-note">Active signed-in sessions: {profile.activeSessions}</p>
        )}
      </Card>
    </AccountShell>
  );
}

export function AccountPendingPage({ title, phase }: { title: string; phase: string }) {
  return (
    <AccountShell title={title}>
      <Card className="account-panel">
        <p className="eyebrow">Pending</p>
        <h2>{title}</h2>
        <p>This section is scheduled for {phase} and is not yet active in the current build.</p>
        <Link className="text-link" to="/account">Back to account overview</Link>
      </Card>
    </AccountShell>
  );
}
