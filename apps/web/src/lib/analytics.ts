const BLOCKED_KEYS = new Set(["email", "phone", "name", "displayName", "address", "token", "password"]);
const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined;
const sentDedupeKeys = new Set<string>();
let ga4Initialized = false;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function isGa4Configured(): boolean {
  return Boolean(measurementId && /^G-[A-Z0-9]+$/i.test(measurementId));
}

export function initGa4() {
  if (ga4Initialized || !isGa4Configured() || typeof window === "undefined") return;
  ga4Initialized = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", measurementId, { send_page_view: false, anonymize_ip: true });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId!)}`;
  document.head.appendChild(script);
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

export function trackEcommerceEventOnce(
  name: "view_item" | "add_to_cart" | "begin_checkout" | "purchase" | "search" | "generate_lead",
  dedupeKey: string,
  params: Record<string, string | number | boolean> = {},
) {
  if (!isGa4Configured() || typeof window.gtag !== "function") return;
  if (sentDedupeKeys.has(dedupeKey)) return;
  sentDedupeKeys.add(dedupeKey);
  window.gtag("event", name, sanitizeAnalyticsParams(params));
}
