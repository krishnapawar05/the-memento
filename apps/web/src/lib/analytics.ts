const BLOCKED_KEYS = new Set(["email", "phone", "name", "displayName", "address", "token", "password"]);
const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function isGa4Configured(): boolean {
  return Boolean(measurementId && /^G-[A-Z0-9]+$/i.test(measurementId));
}

export function sanitizeAnalyticsParams(params: Record<string, string | number | boolean> = {}) {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (BLOCKED_KEYS.has(key) || /email|phone|token|password|secret/i.test(key)) continue;
    clean[key] = value;
  }
  return clean;
}

export function trackPageView(path: string) {
  if (!isGa4Configured() || typeof window.gtag !== "function") return;
  window.gtag("event", "page_view", { page_path: path.split("?")[0] });
}

export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  if (!isGa4Configured() || typeof window.gtag !== "function") return;
  window.gtag("event", name, sanitizeAnalyticsParams(params));
}
