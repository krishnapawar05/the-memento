import type { Prisma } from "@prisma/client";

export type DeliveryOption = {
  id: "standard" | "express";
  label: string;
  description: string;
  amountMinor: number;
  freeOverMinor: number | null;
};

// Configurable defaults pending B2World final shipping/tax approval (D05, D06).
export const DELIVERY_OPTIONS: readonly DeliveryOption[] = [
  {
    id: "standard",
    label: "Standard delivery",
    description: "5–7 business days · Free over ₹2,500",
    amountMinor: 14900,
    freeOverMinor: 250000,
  },
  {
    id: "express",
    label: "Express delivery",
    description: "2–3 business days · Priority handling",
    amountMinor: 29900,
    freeOverMinor: null,
  },
];

export const TAX_RATE_BPS = Number(process.env.MEMENTO_TAX_RATE_BPS ?? 1200); // 12% GST dev default

// Configurable ₹10–₹15 Cash on Delivery surcharge pending B2World final location/distance mapping (D06).
function clampCodMinor(raw: string | undefined, fallback: number): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1500, Math.max(1000, Math.round(value)));
}

export const COD_SURCHARGE_BASE_MINOR = clampCodMinor(process.env.MEMENTO_COD_SURCHARGE_BASE_MINOR, 1000); // ₹10
export const COD_SURCHARGE_REMOTE_MINOR = clampCodMinor(process.env.MEMENTO_COD_SURCHARGE_REMOTE_MINOR, 1500); // ₹15
const COD_LOCAL_PINCODE_PREFIXES = (process.env.MEMENTO_COD_LOCAL_PINCODE_PREFIXES ?? "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

export function computeCodSurchargeMinor(
  paymentMethod: string | null | undefined,
  postalCode?: string | null,
): { codSurchargeMinor: number; codSurchargeReason: string | null } {
  if (paymentMethod !== "COD") {
    return { codSurchargeMinor: 0, codSurchargeReason: null };
  }
  const normalizedPin = (postalCode ?? "").trim();
  if (COD_LOCAL_PINCODE_PREFIXES.length > 0 && normalizedPin) {
    const isLocal = COD_LOCAL_PINCODE_PREFIXES.some((prefix) => normalizedPin.startsWith(prefix));
    return isLocal
      ? { codSurchargeMinor: COD_SURCHARGE_BASE_MINOR, codSurchargeReason: "Local zone COD handling fee (configurable default)" }
      : { codSurchargeMinor: COD_SURCHARGE_REMOTE_MINOR, codSurchargeReason: "Extended zone COD handling fee (configurable default)" };
  }
  return {
    codSurchargeMinor: COD_SURCHARGE_BASE_MINOR,
    codSurchargeReason: "Cash on Delivery handling fee (₹10–₹15 configurable default)",
  };
}

export function computeShippingMinor(optionId: string, afterDiscountMinor: number): { option: DeliveryOption; shippingMinor: number } {
  const option = DELIVERY_OPTIONS.find((item) => item.id === optionId) ?? DELIVERY_OPTIONS[0]!;
  const isFree = option.freeOverMinor !== null && afterDiscountMinor >= option.freeOverMinor;
  return { option, shippingMinor: isFree ? 0 : option.amountMinor };
}

export function computeTaxMinor(taxableMinor: number): number {
  if (taxableMinor <= 0 || !Number.isFinite(TAX_RATE_BPS) || TAX_RATE_BPS <= 0) return 0;
  return Math.round((taxableMinor * TAX_RATE_BPS) / 10000);
}

export type CartItemContext = {
  productId: string;
  categoryId: string;
  lineSubtotalMinor: number;
};

export type CouponEvaluation = {
  applied: boolean;
  code: string | null;
  offerId: string | null;
  couponId: string | null;
  offerTitle: string | null;
  offerKind: string | null;
  allowCoinStacking: boolean;
  eligibleSubtotalMinor: number;
  discountMinor: number;
  message: string | null;
};

function readStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export async function evaluateCoupon(
  tx: Prisma.TransactionClient,
  params: { code?: string | null; userId: string; subtotalMinor: number; items?: CartItemContext[] },
): Promise<CouponEvaluation> {
  const normalized = params.code?.trim().toUpperCase();
  if (!normalized) {
    return {
      applied: false,
      code: null,
      offerId: null,
      couponId: null,
      offerTitle: null,
      offerKind: null,
      allowCoinStacking: true,
      eligibleSubtotalMinor: 0,
      discountMinor: 0,
      message: null,
    };
  }

  const coupon = await tx.coupon.findUnique({
    where: { code: normalized },
    include: { offer: true },
  });
  const now = new Date();
  const reject = (message: string): CouponEvaluation => ({
    applied: false,
    code: normalized,
    offerId: null,
    couponId: null,
    offerTitle: null,
    offerKind: null,
    allowCoinStacking: true,
    eligibleSubtotalMinor: 0,
    discountMinor: 0,
    message,
  });

  if (!coupon || !coupon.active || !coupon.offer.active) {
    return reject("Coupon code is invalid or inactive.");
  }
  const offer = coupon.offer;
  if (offer.startsAt > now || offer.endsAt <= now) {
    return reject("This coupon is outside its valid dates.");
  }

  const allowedCustomers = readStringArray(offer.customerIds);
  if (allowedCustomers.length > 0 && !allowedCustomers.includes(params.userId)) {
    return reject("This coupon is restricted to eligible customer accounts.");
  }

  if (params.subtotalMinor < offer.minSubtotalMinor) {
    return reject(`Minimum order value of ₹${Math.round(offer.minSubtotalMinor / 100)} required.`);
  }
  if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) {
    return reject("Coupon usage limit has been reached.");
  }
  if (offer.perUserLimit !== null) {
    const userRedemptions = await tx.promotionRedemption.count({
      where: { offerId: offer.id, userId: params.userId, status: { not: "REVERSED" } },
    });
    if (userRedemptions >= offer.perUserLimit) {
      return reject("You have already reached the usage limit for this coupon.");
    }
  }
  if (offer.firstOrderOnly || offer.kind === "FIRST_ORDER") {
    const priorOrders = await tx.order.count({
      where: { userId: params.userId, orderStatus: { not: "CANCELLED" } },
    });
    if (priorOrders > 0) {
      return reject("This offer applies to first orders only.");
    }
  }

  // Product- and category-scoped offers only discount matching line items.
  const productIds = readStringArray(offer.productIds);
  const categoryIds = readStringArray(offer.categoryIds);
  let eligibleSubtotalMinor = params.subtotalMinor;
  if ((productIds.length > 0 || categoryIds.length > 0) && params.items) {
    eligibleSubtotalMinor = params.items
      .filter((item) => {
        const matchProduct = productIds.length === 0 || productIds.includes(item.productId);
        const matchCategory = categoryIds.length === 0 || categoryIds.includes(item.categoryId);
        return matchProduct && matchCategory;
      })
      .reduce((sum, item) => sum + item.lineSubtotalMinor, 0);
    if (eligibleSubtotalMinor <= 0) {
      return reject("No items in your bag are eligible for this offer.");
    }
  }

  let discountMinor =
    offer.type === "PERCENTAGE"
      ? Math.round((eligibleSubtotalMinor * Math.min(100, offer.value)) / 100)
      : offer.value;
  if (offer.maxDiscountMinor !== null) discountMinor = Math.min(discountMinor, offer.maxDiscountMinor);
  discountMinor = Math.min(discountMinor, eligibleSubtotalMinor);

  return {
    applied: true,
    code: normalized,
    offerId: offer.id,
    couponId: coupon.id,
    offerTitle: offer.title,
    offerKind: offer.kind,
    allowCoinStacking: offer.allowCoinStacking,
    eligibleSubtotalMinor,
    discountMinor,
    message: `Applied ${offer.title}.`,
  };
}
