import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Notification } from "@/components/shared/feedback";
import { Breadcrumbs } from "@/components/shared/presentation";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/forms";
import { apiRequest, ClientApiError, type SessionResponse } from "./api";
import { useAuth } from "./auth-context";

function AuthShell({
  title,
  eyebrow,
  heading,
  description,
  breadcrumb,
  children,
  footer,
}: {
  title: string;
  eyebrow: string;
  heading: string;
  description: string;
  breadcrumb: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    document.title = title + " | THE MEMENTO";
  }, [title]);

  return (
    <div className="shell auth-page">
      <Breadcrumbs current={breadcrumb} />
      <div className="auth-layout">
        <div className="auth-aside">
          <p className="eyebrow">{eyebrow}</p>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        <section className="auth-card" aria-label={title}>
          {children}
          {footer && <div className="auth-links">{footer}</div>}
        </section>
      </div>
    </div>
  );
}

function LoginForm({
  endpoint,
  redirectTo,
  submitLabel,
  idPrefix,
  staffNotice,
}: {
  endpoint: string;
  redirectTo: string;
  submitLabel: string;
  idPrefix: string;
  staffNotice?: string;
}) {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest<Extract<SessionResponse, { authenticated: true }>>(endpoint, {
        method: "POST",
        body: { email, password },
      });
      setSession(data);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not sign in right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={onSubmit}>
      {staffNotice && (
        <Notification>
          <span className="inline-icon-note">
            <ShieldCheck size={16} aria-hidden="true" />
            {staffNotice}
          </span>
        </Notification>
      )}
      {error && <Notification tone="error">{error}</Notification>}
      <FormField id={idPrefix + "-email"} label="Email address">
        <Input
          id={idPrefix + "-email"}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </FormField>
      <FormField id={idPrefix + "-password"} label="Password">
        <Input
          id={idPrefix + "-password"}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </FormField>
      <Button type="submit" disabled={busy}>
        {busy ? "Signing in…" : submitLabel} <ArrowRight size={16} />
      </Button>
    </form>
  );
}

export function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      breadcrumb="Sign in"
      eyebrow="Customer account"
      heading="Welcome back."
      description="Sign in to manage your profile, saved addresses and account preferences."
      footer={
        <>
          <Link className="text-link" to="/forgot-password">
            Forgot password?
          </Link>
          <Link className="text-link" to="/register">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm endpoint="/auth/login" redirectTo="/account" submitLabel="Sign in" idPrefix="login" />
    </AuthShell>
  );
}

export function AdminLoginPage() {
  return (
    <AuthShell
      title="Admin sign in"
      breadcrumb="Admin sign in"
      eyebrow="Operations portal"
      heading="Admin access."
      description="Sign in with an authorised B2World Admin account to manage approved studio operations."
      footer={
        <Link className="text-link" to="/login">
          Customer sign in
        </Link>
      }
    >
      <LoginForm
        endpoint="/auth/admin/login"
        redirectTo="/admin"
        submitLabel="Sign in to Admin"
        idPrefix="admin-login"
        staffNotice="Authorised staff only. Sign-in attempts are recorded in the security audit log."
      />
    </AuthShell>
  );
}

export function SuperAdminLoginPage() {
  return (
    <AuthShell
      title="Super Admin sign in"
      breadcrumb="Super Admin sign in"
      eyebrow="Governance portal"
      heading="Super Admin access."
      description="Restricted governance access for account management, security monitoring and audit review."
      footer={
        <Link className="text-link" to="/admin/login">
          Admin sign in
        </Link>
      }
    >
      <LoginForm
        endpoint="/auth/super-admin/login"
        redirectTo="/super-admin"
        submitLabel="Sign in to Super Admin"
        idPrefix="super-admin-login"
        staffNotice="Restricted governance portal. All access attempts are logged in append-only audit history."
      />
    </AuthShell>
  );
}

export function RegisterPage() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await apiRequest<{ message: string }>("/auth/register", {
        method: "POST",
        body: { displayName, email, password },
      });
      setMessage(data.message);
      setPassword("");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not create your account right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create account"
      breadcrumb="Create account"
      eyebrow="Customer account"
      heading="Join THE MEMENTO."
      description="Create a customer account to save addresses, preferences and prepare for upcoming features."
      footer={
        <>
          <Link className="text-link" to="/login">
            Already have an account? Sign in
          </Link>
          <Link className="text-link" to="/verify-email">
            Have a verification code?
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit}>
        {error && <Notification tone="error">{error}</Notification>}
        {message && (
          <Notification>
            <p>{message}</p>
            <p className="notice-sub">Email provider delivery is pending B2World configuration.</p>
          </Notification>
        )}
        <FormField id="register-name" label="Full name">
          <Input
            id="register-name"
            autoComplete="name"
            minLength={2}
            maxLength={120}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </FormField>
        <FormField id="register-email" label="Email address">
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </FormField>
        <FormField
          id="register-password"
          label="Password"
          hint="At least 10 characters with an uppercase letter, lowercase letter and number."
        >
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </FormField>
        <Button type="submit" disabled={busy}>
          {busy ? "Submitting…" : "Create account"} <ArrowRight size={16} />
        </Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await apiRequest<{ message: string }>("/auth/password/reset-request", {
        method: "POST",
        body: { email },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not process the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      breadcrumb="Forgot password"
      eyebrow="Account recovery"
      heading="Reset your password."
      description="Enter your email address and we will queue a single-use recovery link if an active account exists."
      footer={
        <>
          <Link className="text-link" to="/login">
            Back to sign in
          </Link>
          <Link className="text-link" to="/reset-password">
            Have a reset token?
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={onSubmit}>
        {error && <Notification tone="error">{error}</Notification>}
        {message && (
          <Notification>
            <p>{message}</p>
            <p className="notice-sub">Email provider delivery is pending B2World configuration.</p>
          </Notification>
        )}
        <FormField id="forgot-email" label="Email address">
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </FormField>
        <Button type="submit" disabled={busy}>
          {busy ? "Requesting…" : "Request reset link"} <ArrowRight size={16} />
        </Button>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await apiRequest<{ message: string }>("/auth/password/reset", {
        method: "POST",
        body: { token, password },
      });
      setMessage(data.message);
      setPassword("");
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not reset your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Reset password"
      breadcrumb="Reset password"
      eyebrow="Account recovery"
      heading="Choose a new password."
      description="Resetting your password signs out all active sessions for your security."
      footer={
        <Link className="text-link" to="/login">
          Return to sign in
        </Link>
      }
    >
      <form className="auth-form" onSubmit={onSubmit}>
        {error && <Notification tone="error">{error}</Notification>}
        {message && <Notification>{message}</Notification>}
        <FormField id="reset-token" label="Reset token" hint="Supplied by the recovery link.">
          <Input id="reset-token" value={token} onChange={(e) => setToken(e.target.value)} required />
        </FormField>
        <FormField
          id="reset-password"
          label="New password"
          hint="At least 10 characters with an uppercase letter, lowercase letter and number."
        >
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </FormField>
        <Button type="submit" disabled={busy}>
          {busy ? "Updating…" : "Update password"} <ArrowRight size={16} />
        </Button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [resendEmail, setResendEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resendMessage, setResendMessage] = useState("");

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await apiRequest<{ message: string }>("/auth/verify-email", {
        method: "POST",
        body: { token },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not verify your email.");
    } finally {
      setBusy(false);
    }
  }

  async function onResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResendMessage("");
    try {
      const data = await apiRequest<{ message: string }>("/auth/verify-email/resend", {
        method: "POST",
        body: { email: resendEmail },
      });
      setResendMessage(data.message);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not request a new link.");
    }
  }

  return (
    <AuthShell
      title="Verify email"
      breadcrumb="Verify email"
      eyebrow="Account verification"
      heading="Confirm your email."
      description="Enter the verification token sent to your email address to activate verified account status."
      footer={
        <Link className="text-link" to="/login">
          Go to sign in
        </Link>
      }
    >
      <form className="auth-form" onSubmit={onVerify}>
        {error && <Notification tone="error">{error}</Notification>}
        {message && <Notification>{message}</Notification>}
        <FormField id="verify-token" label="Verification token">
          <Input id="verify-token" value={token} onChange={(e) => setToken(e.target.value)} required />
        </FormField>
        <Button type="submit" disabled={busy}>
          {busy ? "Verifying…" : "Verify email"} <ArrowRight size={16} />
        </Button>
      </form>
      <hr className="auth-divider" />
      <form className="auth-form" onSubmit={onResend}>
        <p className="eyebrow">Need a new link?</p>
        {resendMessage && <Notification>{resendMessage}</Notification>}
        <FormField id="resend-email" label="Email address">
          <Input
            id="resend-email"
            type="email"
            autoComplete="email"
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            required
          />
        </FormField>
        <Button type="submit" variant="outline">
          Resend verification link
        </Button>
      </form>
    </AuthShell>
  );
}
