import { createHmac, timingSafeEqual } from "node:crypto";

export function razorpayKeyId(): string | undefined {
  return process.env.RAZORPAY_KEY_ID || undefined;
}

function razorpayKeySecret(): string | undefined {
  return process.env.RAZORPAY_KEY_SECRET || undefined;
}

function razorpayWebhookSecret(): string | undefined {
  return process.env.RAZORPAY_WEBHOOK_SECRET || undefined;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(razorpayKeyId() && razorpayKeySecret());
}

export function isCodEnabled(): boolean {
  return process.env.MEMENTO_ENABLE_COD !== "false";
}

function safeHexEqual(actual: string, expected: string): boolean {
  try {
    const a = Buffer.from(actual, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  signature: string;
}): boolean {
  const secret = razorpayKeySecret();
  if (!secret) return false;
  const expected = createHmac("sha256", secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");
  return safeHexEqual(params.signature, expected);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
  const secret = razorpayWebhookSecret();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeHexEqual(signature, expected);
}

function authHeader(): string {
  const id = razorpayKeyId();
  const secret = razorpayKeySecret();
  if (!id || !secret) throw new Error("Razorpay credentials are not configured.");
  return "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");
}

export async function createRazorpayOrder(params: {
  amountMinor: number;
  currency: string;
  receipt: string;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountMinor,
      currency: params.currency,
      receipt: params.receipt,
    }),
  });
  if (!response.ok) {
    throw new Error(`Razorpay order creation failed (${response.status})`);
  }
  return (await response.json()) as { id: string; amount: number; currency: string; status: string };
}

export async function fetchRazorpayPayment(paymentId: string): Promise<{
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method?: string;
}> {
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: { Authorization: authHeader() },
  });
  if (!response.ok) {
    throw new Error(`Razorpay payment lookup failed (${response.status})`);
  }
  return (await response.json()) as {
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    status: string;
    method?: string;
  };
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountMinor: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; status: string; amount: number }> {
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: params.amountMinor,
        notes: params.notes,
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Razorpay refund failed (${response.status})`);
  }
  return (await response.json()) as { id: string; status: string; amount: number };
}
