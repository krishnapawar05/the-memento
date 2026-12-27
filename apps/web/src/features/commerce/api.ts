import type { MediaAssetDto } from "@/features/shop/api";

export type CartItemDto = {
  id: string;
  variantId: string;
  sku: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPriceMinor: number;
  compareAtPriceMinor: number | null;
  lineSubtotalMinor: number;
  currency: string;
  available: number;
  stockOk: boolean;
  image: MediaAssetDto | null;
  customisation: {
    id: string;
    customText: string;
    fontFamily: string;
    textColour: string;
    printCheckStatus: string;
    printCheckNotes: string;
    uploadId: string | null;
  } | null;
  fixture: boolean;
};

export type CartDto = {
  id: string | null;
  version: number;
  items: CartItemDto[];
  subtotalMinor: number;
  currency: string;
  hasStockIssues: boolean;
};

export type CheckoutOptionsDto = {
  deliveryOptions: Array<{
    id: "standard" | "express";
    label: string;
    description: string;
    amountMinor: number;
    freeOverMinor: number | null;
  }>;
  taxRateBps: number;
  paymentMethods: Array<{ id: "UPI" | "CARD" | "NETBANKING" | "WALLET" | "COD"; label: string; enabled: boolean }>;
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  codEnabled: boolean;
  coinsIntegrationReady: boolean;
};

export type QuoteDto = {
  cartVersion: number;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  coinDiscountMinor: number;
  coinsApplied: number;
  availableCoins?: number;
  coinMessage?: string | null;
  rewardsAvailable: boolean;
  coupon: { applied: boolean; code: string | null; discountMinor: number; message: string | null };
  deliveryOption: { id: "standard" | "express"; label: string; description: string };
  shippingMinor: number;
  codSurchargeMinor?: number;
  codSurchargeReason?: string | null;
  taxMinor: number;
  taxRateBps: number;
  totalMinor: number;
  hasStockIssues: boolean;
  itemCount: number;
};

export type OrderSummaryDto = {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  totalMinor: number;
  currency: string;
  createdAt: string;
  paymentIntent: { publicReference: string; status: string; provider: string } | null;
  items: Array<{ id: string; productName: string; variantLabel: string; quantity: number; unitPriceMinor: number; lineSubtotalMinor: number }>;
};

export type OrderDetailDto = Omit<OrderSummaryDto, "items"> & {
  deliveryOption: string;
  subtotalMinor: number;
  discountMinor: number;
  coinDiscountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  couponCode: string | null;
  addressSnapshot: {
    label: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: Array<{
    id: string;
    sku: string;
    productSlug: string;
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPriceMinor: number;
    lineSubtotalMinor: number;
    currency: string;
    customisationSnapshot: { customText?: string; fontFamily?: string; printCheckStatus?: string } | null;
  }>;
  events: Array<{ id: string; previousStatus: string | null; newStatus: string; note: string; trackingRef: string | null; createdAt: string }>;
};

export type PaymentIntentDto = {
  publicReference: string;
  provider: string;
  amountMinor: number;
  currency: string;
  status: string;
  providerOrderId: string | null;
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  order: {
    id: string;
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    paymentMethod: string;
    totalMinor: number;
    currency: string;
  };
  payments: Array<{ id: string; status: string; method: string; amountMinor: number; failureReason: string | null; verifiedAt: string | null }>;
};

// --- Minimal Guest Cart Storage (items only; prices always verified on server after login) ---
const GUEST_KEY = "memento_guest_cart";
export type GuestCartItem = {
  variantId: string;
  quantity: number;
  productSlug: string;
  productName: string;
  variantLabel: string;
};

export function readGuestCart(): GuestCartItem[] {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeGuestCart(items: GuestCartItem[]) {
  try {
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("cart-change"));
  } catch {
    // Ignore storage quota errors
  }
}

export function addGuestCartItem(entry: GuestCartItem) {
  const current = readGuestCart();
  const idx = current.findIndex((item) => item.variantId === entry.variantId);
  if (idx >= 0) {
    current[idx]!.quantity = Math.min(20, current[idx]!.quantity + entry.quantity);
  } else {
    current.push(entry);
  }
  writeGuestCart(current);
}

export function clearGuestCart() {
  try {
    window.localStorage.removeItem(GUEST_KEY);
    window.dispatchEvent(new Event("cart-change"));
  } catch {
    // Ignore
  }
}

export function formatStatusLabel(status: string): string {
  return status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}
