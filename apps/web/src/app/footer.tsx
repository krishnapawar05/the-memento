import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Headphones, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { Notification } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { Wordmark } from "./header";
import { footerGroups } from "./navigation";

type PublicSettings = {
  brandName: string;
  supportEmail: string | null;
  supportPhone: string | null;
  studioAddress: string | null;
  businessHours: string | null;
  isFixture: boolean;
};

function HelpAndNewsletter() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/v1/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "footer" }),
      });
      const payload = (await response.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
      if (!response.ok) {
        setError(payload?.error?.message ?? "Subscription could not be saved.");
      } else {
        setEmail("");
        setNotice(payload?.message ?? "Subscription saved.");
      }
    } catch {
      setError("Network error while saving subscription.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="help-section" aria-label="Support and newsletter">
      <div className="shell help-grid">
        <div>
          <Headphones size={24} />
          <h2>How can we help?</h2>
          <p>Find help with photography services, personalisation and orders.</p>
          <Link to="/contact" className="text-link">Contact & support <ArrowRight size={17} /></Link>
        </div>
        <div>
          <Mail size={24} />
          <h2>Offers & updates</h2>
          <p>Get new arrivals and offers by email.</p>
          <form onSubmit={subscribe} className="newsletter-form">
            <FormField id="newsletter-email" label="Email address">
              <Input
                id="newsletter-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>
            <Button type="submit" variant="outline" disabled={busy}>
              {busy ? "Saving…" : "Subscribe"} <ArrowRight size={16} />
            </Button>
          </form>
          {error && <Notification tone="error">{error}</Notification>}
          {notice && <Notification>{notice}</Notification>}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/site-settings", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicSettings | null) => {
        if (!controller.signal.aborted && data) setSettings(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const hasApprovedContact = Boolean(settings && (settings.supportEmail || settings.supportPhone || settings.studioAddress));

  return (
    <footer>
      <HelpAndNewsletter />
      <div className="site-footer">
        <div className="shell">
          <div className="footer-grid">
            <div className="footer-brand">
              <Wordmark />
              <p>Photography, personalised keepsakes and gifts from B2World.</p>
              {hasApprovedContact ? (
                <p className="footer-fixture">
                  {[settings?.supportEmail, settings?.supportPhone, settings?.studioAddress, settings?.businessHours]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : (
                <p className="footer-fixture">Development preview. Studio contact details are pending approval.</p>
              )}
            </div>
            {footerGroups.map((group) => (
              <nav key={group.title} aria-label={group.title + " footer links"}>
                <p className="footer-title">{group.title}</p>
                <ul>{group.links.map((link) => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>)}</ul>
              </nav>
            ))}
          </div>
          <div className="footer-bottom">
            <p>{settings?.brandName ?? "THE MEMENTO"} · B2World</p>
            <nav aria-label="Legal"><Link to="/policies/privacy">Privacy</Link><Link to="/policies/terms">Terms</Link></nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
