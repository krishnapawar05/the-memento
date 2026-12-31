import { useSiteSettings } from "./site-settings";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Notification } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { Wordmark } from "./header";
import { footerGroups } from "./navigation";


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
          <h2>New in the shop</h2>
          <p>Subscribe for new products and offers. See our <Link className="text-link" to="/policies/privacy">privacy policy</Link>.</p>
          <form onSubmit={subscribe} className="newsletter-form">
            <FormField id="newsletter-email" label="Email address">
              <Input
                id="newsletter-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>
            <Button type="submit" variant="outline" disabled={busy}>
              <span className="sr-only">{busy ? "Saving…" : "Subscribe"}</span> <ArrowRight size={16} />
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
  const settings = useSiteSettings();
  const hasApprovedContact = Boolean(settings && (settings.supportEmail || settings.supportPhone || settings.studioAddress || settings.businessHours));

  return (
    <footer>
      <HelpAndNewsletter />
      <div className="site-footer">
        <div className="shell">
          <div className="footer-grid">
            <div className="footer-brand">
              <Wordmark />
              <Link to="/contact" className="text-link">Contact & support</Link>
              {hasApprovedContact ? (
                <p className="footer-fixture">
                  {[settings?.supportEmail, settings?.supportPhone, settings?.studioAddress, settings?.businessHours]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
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
            <Link to="/about">About THE MEMENTO</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
