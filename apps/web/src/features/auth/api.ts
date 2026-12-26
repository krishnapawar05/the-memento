export type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  emailVerifiedAt: string | null;
  marketingOptIn: boolean;
  whatsappOptIn: boolean;
  roles: string[];
  permissions: string[];
};

export type SessionResponse =
  | { authenticated: false }
  | { authenticated: true; portal: string; csrfToken: string | null; user: AuthUser };

export type AccountProfile = AuthUser & {
  createdAt: string;
  updatedAt: string;
  activeSessions: number;
};

export type CustomerAddress = {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
};

export class ClientApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

function readCsrfCookie(): string | undefined {
  const part = document.cookie
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith("memento_csrf="));
  return part ? decodeURIComponent(part.slice("memento_csrf=".length)) : undefined;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; csrfToken?: string | null } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && method !== "HEAD") {
    const csrf = options.csrfToken ?? readCsrfCookie();
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  const response = await fetch("/api/v1" + path, {
    method,
    credentials: "same-origin",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.ok && method !== "GET" && path.startsWith("/cart")) window.dispatchEvent(new Event("cart-change"));
  if (response.status === 204) return undefined as T;
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Response may not be JSON on unexpected proxy failure.
  }

  if (!response.ok) {
    const err =
      payload && typeof payload === "object" && "error" in payload && payload.error && typeof payload.error === "object"
        ? (payload.error as { code?: string; message?: string })
        : {};
    throw new ClientApiError(
      response.status,
      err.code ?? "REQUEST_FAILED",
      err.message ?? "The request could not be completed. Please try again.",
    );
  }

  return payload as T;
}
