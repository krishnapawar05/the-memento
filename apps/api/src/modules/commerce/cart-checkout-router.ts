import { randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { requireAuth, requireCsrf } from "../access/staff-session.js";
import { availableStock, effectivePriceMinor } from "../catalogue/shared.js";
import { applyCoinTransaction, awardPurchaseCoins, computeCoinRedemption, reverseOrderCoins } from "../rewards/ledger.js";
import { qualifyReferralForOrder, reverseOrderPromotions } from "../marketing/service.js";
import { enqueueNotification } from "../notifications/service.js";
import { DELIVERY_OPTIONS, TAX_RATE_BPS, computeCodSurchargeMinor, computeShippingMinor, computeTaxMinor, evaluateCoupon } from "./pricing.js";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  isCodEnabled,
  isRazorpayConfigured,
  razorpayKeyId,
  verifyRazorpayPaymentSignature,
} from "./razorpay.js";

export const commerceRouter = Router();

commerceRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const RESERVATION_HOLD_MS = 30 * 60 * 1000;

function orderNumber(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `MEM-${stamp}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function publicReference(): string {
  return `PAY-${randomBytes(8).toString("hex").toUpperCase()}`;
}

function requireOrderableDesign(design: {
  status: string;
  printCheckStatus: string;
  uploadId: string | null;
  customText: string;
}) {
  if (design.status !== "SAVED" || design.printCheckStatus === "FAILED" ||
      (!design.uploadId && !design.customText.trim())) {
    throw new ApiError(422, "PRINT_CHECK_FAILED", "This design is unfinished. Open the customiser and save a print-ready version before ordering.");
  }
}

function itemFingerprint(variantId: string, customisationId: string | null, generatedDesignId: string | null = null): string {
  return `${variantId}:${customisationId ?? "plain"}:${generatedDesignId ?? "none"}`;
}

async function getOrCreateActiveCart(tx: Prisma.TransactionClient, userId: string) {
  const existing = await tx.cart.findFirst({
    where: { userId, status: "ACTIVE" },
  });
  if (existing) return existing;
  return tx.cart.create({ data: { userId, status: "ACTIVE", version: 1 } });
}

async function loadCartProjection(tx: Prisma.TransactionClient, userId: string) {
  const cart = await tx.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: {
            include: {
              inventory: true,
              product: {
                include: {
                  images: {
                    where: { asset: { rightsCleared: true } },
                    orderBy: { position: "asc" },
                    take: 1,
                    include: { asset: { select: { stem: true, alt: true, width: true, height: true, variantWidths: true } } },
                  },
                },
              },
            },
          },
          customisation: {
            select: {
              id: true,
              customText: true,
              fontFamily: true,
              textColour: true,
              printCheckStatus: true,
              printCheckNotes: true,
              uploadId: true,
            },
          },
          generatedDesign: {
            select: {
              id: true,
              title: true,
              printCheckStatus: true,
              printCheckNotes: true,
            },
          },
        },
      },
    },
  });

  if (!cart) {
    return { id: null, version: 0, items: [], subtotalMinor: 0, currency: "INR", hasStockIssues: false };
  }

  let subtotalMinor = 0;
  let hasStockIssues = false;
  const items = cart.items.map((item) => {
    const unitPriceMinor = effectivePriceMinor(item.variant);
    const available = availableStock(item.variant.inventory);
    const published = item.variant.status === "PUBLISHED" && item.variant.product.status === "PUBLISHED";
    const stockOk = published && available >= item.quantity;
    if (!stockOk) hasStockIssues = true;
    const lineSubtotalMinor = unitPriceMinor * item.quantity;
    subtotalMinor += lineSubtotalMinor;

    return {
      id: item.id,
      variantId: item.variantId,
      sku: item.variant.sku,
      productId: item.variant.product.id,
      categoryId: item.variant.product.categoryId,
      productSlug: item.variant.product.slug,
      productName: item.variant.product.name,
      variantLabel: item.variant.label,
      quantity: item.quantity,
      unitPriceMinor,
      compareAtPriceMinor: item.variant.discountedPriceMinor !== null ? item.variant.priceMinor : null,
      lineSubtotalMinor,
      currency: item.variant.currency,
      available,
      stockOk,
      image: item.variant.product.images[0]?.asset ?? null,
      customisation: item.customisation,
      generatedDesign: item.generatedDesign,
      fixture: item.variant.product.fixture,
    };
  });

  return { id: cart.id, version: cart.version, items, subtotalMinor, currency: "INR", hasStockIssues };
}

commerceRouter.get("/checkout/options", (_request, response) => {
  response.json({
    deliveryOptions: DELIVERY_OPTIONS,
    taxRateBps: TAX_RATE_BPS,
    paymentMethods: [
      ...(isRazorpayConfigured()
        ? [
            { id: "UPI", label: "UPI (Razorpay)", enabled: true },
            { id: "CARD", label: "Debit / Credit Card (Razorpay)", enabled: true },
            { id: "NETBANKING", label: "Net Banking (Razorpay)", enabled: true },
            { id: "WALLET", label: "Wallets (Razorpay)", enabled: true },
          ]
        : [
            { id: "UPI", label: "UPI (Razorpay — credentials pending)", enabled: false },
            { id: "CARD", label: "Debit / Credit Card (Razorpay — credentials pending)", enabled: false },
            { id: "NETBANKING", label: "Net Banking (Razorpay — credentials pending)", enabled: false },
            { id: "WALLET", label: "Wallets (Razorpay — credentials pending)", enabled: false },
          ]),
      ...(isCodEnabled() ? [{ id: "COD", label: "Cash on Delivery", enabled: true }] : []),
    ],
    razorpayConfigured: isRazorpayConfigured(),
    razorpayKeyId: isRazorpayConfigured() ? razorpayKeyId() : null,
    codEnabled: isCodEnabled(),
    coinsIntegrationReady: true,
  });
});

// --- Cart ---
commerceRouter.get("/cart", async (request, response) => {
  const session = await requireAuth(request);
  response.json(await loadCartProjection(db, session.actorId));
});

const addCartItemSchema = z
  .object({
    variantId: uuidSchema,
    quantity: z.number().int().min(1).max(20),
    customisationId: uuidSchema.nullable().optional(),
    generatedDesignId: uuidSchema.nullable().optional(),
  })
  .strict();

commerceRouter.post("/cart/items", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const data = addCartItemSchema.parse(request.body);

  const projection = await db.$transaction(async (tx) => {
    const variant = found(
      await tx.productVariant.findFirst({
        where: { id: data.variantId, status: "PUBLISHED", product: { status: "PUBLISHED" } },
        include: { inventory: true },
      }),
      "Selected variant is unavailable.",
    );
    if (data.customisationId) {
      const saved = found(
        await tx.savedCustomisation.findFirst({
          where: { id: data.customisationId, userId: session.actorId, variantId: variant.id, status: "SAVED" },
        }),
        "Saved design not found for this variant.",
      );
      requireOrderableDesign(saved);
    }
    if (data.generatedDesignId) {
      const design = found(
        await tx.generatedDesign.findFirst({
          where: { id: data.generatedDesignId, userId: session.actorId, status: "SAVED" },
        }),
        "Generated design not found.",
      );
      if (design.printCheckStatus === "FAILED") {
        throw new ApiError(422, "PRINT_CHECK_FAILED", "This design failed print-quality validation and cannot be purchased yet.");
      }
    }

    const avail = availableStock(variant.inventory);
    const cart = await getOrCreateActiveCart(tx, session.actorId);
    const fp = itemFingerprint(variant.id, data.customisationId ?? null, data.generatedDesignId ?? null);
    const existing = await tx.cartItem.findUnique({ where: { cartId_fingerprint: { cartId: cart.id, fingerprint: fp } } });
    const nextQty = (existing?.quantity ?? 0) + data.quantity;
    if (nextQty > avail) {
      throw new ApiError(409, "INSUFFICIENT_STOCK", `Only ${avail} available for ${variant.label}.`);
    }
    if (nextQty > 50) {
      throw new ApiError(422, "QUANTITY_LIMIT", "Maximum 50 units per line item.");
    }

    if (existing) {
      await tx.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty } });
    } else {
      await tx.cartItem.create({
        data: {
          cartId: cart.id,
          variantId: variant.id,
          customisationId: data.customisationId ?? null,
          generatedDesignId: data.generatedDesignId ?? null,
          fingerprint: fp,
          quantity: nextQty,
        },
      });
    }
    await tx.cart.update({ where: { id: cart.id }, data: { version: { increment: 1 } } });
    return loadCartProjection(tx, session.actorId);
  });

  response.status(201).json(projection);
});

commerceRouter.patch("/cart/items/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const itemId = uuidSchema.parse(request.params.id);
  const { quantity } = z.object({ quantity: z.number().int().min(1).max(50) }).strict().parse(request.body);

  const projection = await db.$transaction(async (tx) => {
    const item = found(
      await tx.cartItem.findFirst({
        where: { id: itemId, cart: { userId: session.actorId, status: "ACTIVE" } },
        include: { variant: { include: { inventory: true } } },
      }),
      "Cart item not found.",
    );
    const avail = availableStock(item.variant.inventory);
    if (quantity > avail) {
      throw new ApiError(409, "INSUFFICIENT_STOCK", `Only ${avail} available.`);
    }
    await tx.cartItem.update({ where: { id: item.id }, data: { quantity } });
    await tx.cart.update({ where: { id: item.cartId }, data: { version: { increment: 1 } } });
    return loadCartProjection(tx, session.actorId);
  });

  response.json(projection);
});

commerceRouter.delete("/cart/items/:id", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const itemId = uuidSchema.parse(request.params.id);

  const projection = await db.$transaction(async (tx) => {
    const item = found(
      await tx.cartItem.findFirst({
        where: { id: itemId, cart: { userId: session.actorId, status: "ACTIVE" } },
      }),
      "Cart item not found.",
    );
    await tx.cartItem.delete({ where: { id: item.id } });
    await tx.cart.update({ where: { id: item.cartId }, data: { version: { increment: 1 } } });
    return loadCartProjection(tx, session.actorId);
  });

  response.json(projection);
});

commerceRouter.post("/cart/merge", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const { items } = z
    .object({
      items: z
        .array(z.object({ variantId: uuidSchema, quantity: z.number().int().min(1).max(20) }).strict())
        .max(20),
    })
    .strict()
    .parse(request.body);

  const projection = await db.$transaction(async (tx) => {
    const cart = await getOrCreateActiveCart(tx, session.actorId);
    for (const entry of items) {
      const variant = await tx.productVariant.findFirst({
        where: { id: entry.variantId, status: "PUBLISHED", product: { status: "PUBLISHED" } },
        include: { inventory: true },
      });
      if (!variant) continue;
      const avail = availableStock(variant.inventory);
      if (avail <= 0) continue;
      const fp = itemFingerprint(variant.id, null);
      const existing = await tx.cartItem.findUnique({ where: { cartId_fingerprint: { cartId: cart.id, fingerprint: fp } } });
      const cappedQty = Math.min(avail, Math.min(50, (existing?.quantity ?? 0) + entry.quantity));
      if (existing) {
        await tx.cartItem.update({ where: { id: existing.id }, data: { quantity: cappedQty } });
      } else {
        await tx.cartItem.create({ data: { cartId: cart.id, variantId: variant.id, fingerprint: fp, quantity: cappedQty } });
      }
    }
    await tx.cart.update({ where: { id: cart.id }, data: { version: { increment: 1 } } });
    return loadCartProjection(tx, session.actorId);
  });

  response.json(projection);
});

// --- Server-authoritative Quote ---
const quoteSchema = z
  .object({
    deliveryOptionId: z.enum(["standard", "express"]).default("standard"),
    couponCode: z.string().trim().max(40).nullable().optional(),
    coinsToRedeem: z.number().int().min(0).max(1_000_000).default(0),
    paymentMethod: z.enum(["UPI", "CARD", "NETBANKING", "WALLET", "COD"]).optional(),
    addressId: uuidSchema.nullable().optional(),
  })
  .strict();

commerceRouter.post("/cart/quote", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const input = quoteSchema.parse(request.body);

  const quote = await db.$transaction(
    async (tx) => {
      const cart = await loadCartProjection(tx, session.actorId);
      const address = input.addressId
        ? await tx.customerAddress.findFirst({ where: { id: input.addressId, userId: session.actorId }, select: { postalCode: true } })
        : null;
      const coupon = await evaluateCoupon(tx, {
        code: input.couponCode,
        userId: session.actorId,
        subtotalMinor: cart.subtotalMinor,
        items: cart.items.map((i) => ({
          productId: i.productId,
          categoryId: i.categoryId,
          lineSubtotalMinor: i.lineSubtotalMinor,
        })),
      });
      const afterDiscount = Math.max(0, cart.subtotalMinor - coupon.discountMinor);
      const { option, shippingMinor } = computeShippingMinor(input.deliveryOptionId, afterDiscount);
      const taxMinor = computeTaxMinor(afterDiscount);
      const { codSurchargeMinor, codSurchargeReason } = computeCodSurchargeMinor(input.paymentMethod, address?.postalCode);
      const preCoinTotal = afterDiscount + shippingMinor + codSurchargeMinor + taxMinor;
      const stackingBlocked = coupon.applied && !coupon.allowCoinStacking && input.coinsToRedeem > 0;
      const coinRedemption = await computeCoinRedemption(
        tx,
        session.actorId,
        stackingBlocked ? 0 : input.coinsToRedeem,
        preCoinTotal,
      );
      const totalMinor = Math.max(0, preCoinTotal - coinRedemption.coinDiscountMinor);

      return {
        cartVersion: cart.version,
        currency: "INR",
        subtotalMinor: cart.subtotalMinor,
        discountMinor: coupon.discountMinor,
        coinDiscountMinor: coinRedemption.coinDiscountMinor,
        coinsApplied: coinRedemption.coinsApplied,
        availableCoins: coinRedemption.availableCoins,
        coinMessage: stackingBlocked ? "This coupon cannot be combined with reward coins." : coinRedemption.message,
        rewardsAvailable: true,
        coupon,
        deliveryOption: option,
        shippingMinor,
        codSurchargeMinor,
        codSurchargeReason,
        taxMinor,
        taxRateBps: TAX_RATE_BPS,
        totalMinor,
        hasStockIssues: cart.hasStockIssues,
        itemCount: cart.items.reduce((sum, i) => sum + i.quantity, 0),
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(quote);
});

// --- Checkout (Serializable, Idempotent, Inventory Reservation) ---
const checkoutSchema = z
  .object({
    cartVersion: z.number().int().min(1),
    addressId: uuidSchema,
    deliveryOptionId: z.enum(["standard", "express"]).default("standard"),
    couponCode: z.string().trim().max(40).nullable().optional(),
    coinsToRedeem: z.number().int().min(0).max(1_000_000).default(0),
    paymentMethod: z.enum(["UPI", "CARD", "NETBANKING", "WALLET", "COD"]),
    policyAccepted: z.literal(true, { errorMap: () => ({ message: "Accept the terms and policies to place your order." }) }),
  })
  .strict();

commerceRouter.post("/checkout", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const idempotencyKey = z.string().trim().min(8).max(120).parse(request.get("Idempotency-Key"));
  const data = checkoutSchema.parse(request.body);

  if (data.paymentMethod === "COD" && !isCodEnabled()) {
    throw new ApiError(422, "METHOD_DISABLED", "Cash on Delivery is currently disabled.");
  }
  if (data.paymentMethod !== "COD" && !isRazorpayConfigured()) {
    throw new ApiError(
      503,
      "GATEWAY_NOT_CONFIGURED",
      "Online Razorpay payments require RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET credentials. Choose Cash on Delivery or configure sandbox keys.",
    );
  }

  const result = await db.$transaction(
    async (tx) => {
      // Idempotency: return canonical order on retry.
      const replay = await tx.order.findUnique({
        where: { userId_idempotencyKey: { userId: session.actorId, idempotencyKey } },
        include: { paymentIntent: true },
      });
      if (replay) return { replayed: true, order: replay };

      const address = found(
        await tx.customerAddress.findFirst({ where: { id: data.addressId, userId: session.actorId } }),
        "Delivery address not found.",
      );
      const cart = await tx.cart.findFirst({
        where: { userId: session.actorId, status: "ACTIVE" },
        include: {
          items: {
            include: {
              variant: { include: { inventory: true, product: true } },
              customisation: true,
              generatedDesign: true,
            },
          },
        },
      });
      if (!cart || cart.items.length === 0) {
        throw new ApiError(422, "CART_EMPTY", "Your cart is empty.");
      }
      if (cart.version !== data.cartVersion) {
        throw new ApiError(409, "STALE_CART", "Your cart changed in another tab. Refresh the quote before placing your order.");
      }

      // Compute server-authoritative pricing & reserve stock.
      let subtotalMinor = 0;
      const lineSnapshots: Array<{
        variantId: string;
        inventoryId: string;
        sku: string;
        productSlug: string;
        productName: string;
        variantLabel: string;
        quantity: number;
        unitPriceMinor: number;
        lineSubtotalMinor: number;
        currency: string;
        customisationSnapshot: Prisma.InputJsonValue | typeof Prisma.DbNull;
      }> = [];

      for (const item of cart.items.sort((a, b) => a.variantId.localeCompare(b.variantId))) {
        if (item.variant.status !== "PUBLISHED" || item.variant.product.status !== "PUBLISHED") {
          throw new ApiError(409, "VARIANT_UNAVAILABLE", `${item.variant.product.name} is no longer available.`);
        }
        const inv = item.variant.inventory;
        if (!inv || availableStock(inv) < item.quantity) {
          throw new ApiError(409, "INSUFFICIENT_STOCK", `Insufficient stock for ${item.variant.product.name} (${item.variant.label}).`);
        }
        if (item.customisation) requireOrderableDesign(item.customisation);
        if (item.generatedDesign && item.generatedDesign.printCheckStatus === "FAILED") {
          throw new ApiError(422, "PRINT_CHECK_FAILED", `Generated design for ${item.variant.product.name} did not pass print-quality validation.`);
        }

        const unitPriceMinor = effectivePriceMinor(item.variant);
        const lineSubtotalMinor = unitPriceMinor * item.quantity;
        subtotalMinor += lineSubtotalMinor;

        lineSnapshots.push({
          variantId: item.variantId,
          inventoryId: inv.id,
          sku: item.variant.sku,
          productSlug: item.variant.product.slug,
          productName: item.variant.product.name,
          variantLabel: item.variant.label,
          quantity: item.quantity,
          unitPriceMinor,
          lineSubtotalMinor,
          currency: item.variant.currency,
          customisationSnapshot: item.generatedDesign
            ? ({
                type: "generated_design",
                generatedDesignId: item.generatedDesign.id,
                title: item.generatedDesign.title,
                printFileRef: `/api/v1/studio/designs/${item.generatedDesign.id}/file`,
                widthPx: item.generatedDesign.widthPx,
                heightPx: item.generatedDesign.heightPx,
                printCheckStatus: item.generatedDesign.printCheckStatus,
              } as Prisma.InputJsonValue)
            : item.customisation
              ? ({
                  id: item.customisation.id,
                  customText: item.customisation.customText,
                  fontFamily: item.customisation.fontFamily,
                  textColour: item.customisation.textColour,
                  uploadId: item.customisation.uploadId,
                  cropJson: item.customisation.cropJson,
                  printCheckStatus: item.customisation.printCheckStatus,
                } as Prisma.InputJsonValue)
              : Prisma.DbNull,
        });
      }

      const coupon = await evaluateCoupon(tx, {
        code: data.couponCode,
        userId: session.actorId,
        subtotalMinor,
        items: cart.items.map((i) => ({
          productId: i.variant.product.id,
          categoryId: i.variant.product.categoryId,
          lineSubtotalMinor: effectivePriceMinor(i.variant) * i.quantity,
        })),
      });
      if (data.couponCode?.trim() && !coupon.applied) {
        throw new ApiError(422, "INVALID_COUPON", coupon.message ?? "Coupon code cannot be applied.");
      }
      if (coupon.applied && !coupon.allowCoinStacking && data.coinsToRedeem > 0) {
        throw new ApiError(422, "COIN_STACKING_BLOCKED", "This coupon cannot be combined with reward coins.");
      }

      const afterDiscount = Math.max(0, subtotalMinor - coupon.discountMinor);
      const { option, shippingMinor } = computeShippingMinor(data.deliveryOptionId, afterDiscount);
      const taxMinor = computeTaxMinor(afterDiscount);
      const { codSurchargeMinor, codSurchargeReason } = computeCodSurchargeMinor(data.paymentMethod, address.postalCode);
      const preCoinTotal = afterDiscount + shippingMinor + codSurchargeMinor + taxMinor;
      const coinRedemption = await computeCoinRedemption(tx, session.actorId, data.coinsToRedeem, preCoinTotal);
      if (data.coinsToRedeem > 0 && coinRedemption.coinsApplied === 0) {
        throw new ApiError(422, "INVALID_COIN_REDEMPTION", coinRedemption.message ?? "Coins cannot be applied to this order.");
      }
      const totalMinor = Math.max(0, preCoinTotal - coinRedemption.coinDiscountMinor);

      const isCod = data.paymentMethod === "COD";
      const createdOrder = await tx.order.create({
        data: {
          orderNumber: orderNumber(),
          userId: session.actorId,
          sourceCartId: cart.id,
          sourceCartVer: cart.version,
          idempotencyKey,
          orderStatus: isCod ? "CONFIRMED" : "PENDING_CONFIRMATION",
          paymentStatus: "PENDING",
          paymentMethod: data.paymentMethod,
          deliveryOption: option.id,
          currency: "INR",
          subtotalMinor,
          discountMinor: coupon.discountMinor,
          coinsApplied: coinRedemption.coinsApplied,
          coinDiscountMinor: coinRedemption.coinDiscountMinor,
          shippingMinor: shippingMinor + codSurchargeMinor,
          taxMinor,
          totalMinor,
          couponCode: coupon.applied ? coupon.code : null,
          promotionSnapshot: coupon.applied
            ? ({
                offerId: coupon.offerId,
                offerTitle: coupon.offerTitle,
                offerKind: coupon.offerKind,
                couponCode: coupon.code,
                discountMinor: coupon.discountMinor,
                eligibleSubtotalMinor: coupon.eligibleSubtotalMinor,
                allowCoinStacking: coupon.allowCoinStacking,
              } as Prisma.InputJsonValue)
            : Prisma.DbNull,
          policyAcceptedAt: new Date(),
          addressSnapshot: {
            label: address.label,
            recipientName: address.recipientName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            country: address.country,
            ...(codSurchargeMinor > 0
              ? { baseShippingMinor: shippingMinor, codSurchargeMinor, codSurchargeReason }
              : {}),
          },
          events: {
            create: {
              actorId: session.actorId,
              previousStatus: null,
              newStatus: isCod ? "CONFIRMED" : "PENDING_CONFIRMATION",
              note: isCod ? "Order confirmed with Cash on Delivery." : "Order created; awaiting verified payment.",
            },
          },
        },
      });

      const expiresAt = new Date(Date.now() + RESERVATION_HOLD_MS);
      for (const line of lineSnapshots) {
        await tx.inventory.update({
          where: { id: line.inventoryId },
          data: { reserved: { increment: line.quantity }, version: { increment: 1 } },
        });
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: createdOrder.id,
            variantId: line.variantId,
            sku: line.sku,
            productSlug: line.productSlug,
            productName: line.productName,
            variantLabel: line.variantLabel,
            quantity: line.quantity,
            unitPriceMinor: line.unitPriceMinor,
            lineSubtotalMinor: line.lineSubtotalMinor,
            currency: line.currency,
            customisationSnapshot: line.customisationSnapshot,
          },
        });
        await tx.inventoryReservation.create({
          data: {
            inventoryId: line.inventoryId,
            orderItemId: orderItem.id,
            quantity: line.quantity,
            status: "HELD",
            expiresAt,
          },
        });
      }

      if (coinRedemption.coinsApplied > 0) {
        await applyCoinTransaction(tx, {
          userId: session.actorId,
          type: "RESERVE_ORDER",
          direction: "DEBIT",
          amount: coinRedemption.coinsApplied,
          source: `Redeemed on order ${createdOrder.orderNumber}`,
          idempotencyKey: `order-reserve:${createdOrder.id}`,
          orderId: createdOrder.id,
          actorId: session.actorId,
          reason: "Order checkout coin redemption",
          metadata: {
            coinValueMinor: coinRedemption.config.coinValueMinor,
            minRedeemCoins: coinRedemption.config.minRedeemCoins,
            maxCoinsPerOrder: coinRedemption.config.maxCoinsPerOrder,
            coinDiscountMinor: coinRedemption.coinDiscountMinor,
          },
        });
      }

      if (coupon.applied && coupon.offerId) {
        await tx.offer.update({ where: { id: coupon.offerId }, data: { usedCount: { increment: 1 } } });
        await tx.promotionRedemption.create({
          data: {
            offerId: coupon.offerId,
            couponId: coupon.couponId,
            orderId: createdOrder.id,
            userId: session.actorId,
            discountMinor: coupon.discountMinor,
            status: "APPLIED",
          },
        });
      }

      const intent = await tx.paymentIntent.create({
        data: {
          publicReference: publicReference(),
          orderId: createdOrder.id,
          provider: isCod ? "COD" : "RAZORPAY",
          purpose: "ORDER_PAYMENT",
          amountMinor: totalMinor,
          currency: "INR",
          status: "PENDING",
        },
      });

      await tx.cart.update({ where: { id: cart.id }, data: { status: "CONVERTED" } });

      // Notify authorised Admins/Super Admins idempotently (IN_APP delivered; EMAIL queued honestly as PENDING_PROVIDER).
      const formattedTotal = `₹${(totalMinor / 100).toFixed(2)}`;
      const staffRecipients = await tx.user.findMany({
        where: {
          active: true,
          roles: { some: { role: { code: { in: ["ADMIN", "SUPER_ADMIN"] } } } },
        },
        select: { id: true, email: true },
      });
      for (const staff of staffRecipients) {
        await enqueueNotification(tx, {
          userId: staff.id,
          recipient: staff.email,
          template: "order_placed_admin",
          channel: "IN_APP",
          vars: {
            orderNumber: createdOrder.orderNumber,
            total: formattedTotal,
            paymentMethod: data.paymentMethod,
            paymentStatus: "PENDING",
          },
          idempotencyKey: `order-admin:${createdOrder.id}:${staff.id}:IN_APP`,
        });
        await enqueueNotification(tx, {
          userId: staff.id,
          recipient: staff.email,
          template: "order_placed_admin",
          channel: "EMAIL",
          vars: {
            orderNumber: createdOrder.orderNumber,
            total: formattedTotal,
            paymentMethod: data.paymentMethod,
            paymentStatus: "PENDING",
          },
          idempotencyKey: `order-admin:${createdOrder.id}:${staff.id}:EMAIL`,
        });
      }

      return { replayed: false, order: { ...createdOrder, paymentIntent: intent } };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.status(result.replayed ? 200 : 201).json({
    orderId: result.order.id,
    orderNumber: result.order.orderNumber,
    orderStatus: result.order.orderStatus,
    paymentStatus: result.order.paymentStatus,
    paymentReference: result.order.paymentIntent?.publicReference ?? null,
    totalMinor: result.order.totalMinor,
    currency: result.order.currency,
    replayed: result.replayed,
  });
});

// --- Customer Orders ---
commerceRouter.get("/orders", async (request, response) => {
  const session = await requireAuth(request);
  const items = await db.order.findMany({
    where: { userId: session.actorId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      paymentIntent: { select: { publicReference: true, status: true, provider: true } },
      items: { select: { id: true, productName: true, variantLabel: true, quantity: true, unitPriceMinor: true, lineSubtotalMinor: true } },
    },
  });
  response.json({ items });
});

commerceRouter.get("/orders/:id", async (request, response) => {
  const session = await requireAuth(request);
  const order = found(
    await db.order.findFirst({
      where: { id: uuidSchema.parse(request.params.id), userId: session.actorId },
      include: {
        items: true,
        events: { orderBy: { createdAt: "asc" } },
        paymentIntent: { include: { payments: { include: { refunds: true }, orderBy: { createdAt: "desc" } } } },
      },
    }),
    "Order not found.",
  );
  response.json(order);
});

commerceRouter.get("/orders/:id/receipt", async (request, response) => {
  const session = await requireAuth(request);
  const order = found(
    await db.order.findFirst({
      where: { id: uuidSchema.parse(request.params.id), userId: session.actorId },
      include: {
        items: true,
        paymentIntent: { include: { payments: { where: { status: "CAPTURED" }, include: { refunds: true } } } },
      },
    }),
    "Order not found.",
  );
  response.json({
    receiptNumber: `RCPT-${order.orderNumber}`,
    orderNumber: order.orderNumber,
    issuedAt: order.createdAt,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    addressSnapshot: order.addressSnapshot,
    items: order.items,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    shippingMinor: order.shippingMinor,
    taxMinor: order.taxMinor,
    totalMinor: order.totalMinor,
    currency: order.currency,
    capturedPayments: order.paymentIntent?.payments ?? [],
  });
});

commerceRouter.post("/orders/:id/cancel", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const orderId = uuidSchema.parse(request.params.id);

  const cancelled = await db.$transaction(
    async (tx) => {
      const order = found(
        await tx.order.findFirst({
          where: { id: orderId, userId: session.actorId },
          include: { items: { include: { reservation: true } } },
        }),
        "Order not found.",
      );
      if (!["PENDING_CONFIRMATION", "CONFIRMED"].includes(order.orderStatus)) {
        throw new ApiError(409, "CANCEL_NOT_ALLOWED", "This order can no longer be cancelled online.");
      }

      for (const item of order.items) {
        if (item.reservation && item.reservation.status === "HELD") {
          await tx.inventoryReservation.update({
            where: { id: item.reservation.id },
            data: { status: "RELEASED" },
          });
          await tx.inventory.update({
            where: { id: item.reservation.inventoryId },
            data: { reserved: { decrement: item.reservation.quantity }, version: { increment: 1 } },
          });
        }
      }

      await reverseOrderCoins(tx, order.id, session.actorId, "Reversed on customer order cancellation");
      await reverseOrderPromotions(tx, order.id);

      const next = await tx.order.update({
        where: { id: order.id },
        data: { orderStatus: "CANCELLED" },
      });
      await tx.orderStatusEvent.create({
        data: {
          orderId: order.id,
          actorId: session.actorId,
          previousStatus: order.orderStatus,
          newStatus: "CANCELLED",
          note: "Cancelled by customer. Held inventory released.",
        },
      });
      return next;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json(cancelled);
});

// --- Payment Intents & Razorpay verification ---
commerceRouter.get("/payment-intents/:reference", async (request, response) => {
  const session = await requireAuth(request);
  const reference = z.string().trim().min(4).max(60).parse(request.params.reference);
  const intent = found(
    await db.paymentIntent.findFirst({
      where: { publicReference: reference, order: { userId: session.actorId } },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderStatus: true,
            paymentStatus: true,
            paymentMethod: true,
            totalMinor: true,
            currency: true,
          },
        },
        payments: { orderBy: { createdAt: "desc" }, select: { id: true, status: true, method: true, amountMinor: true, failureReason: true, verifiedAt: true } },
      },
    }),
    "Payment reference not found.",
  );
  response.json({
    ...intent,
    razorpayConfigured: isRazorpayConfigured(),
    razorpayKeyId: isRazorpayConfigured() ? razorpayKeyId() : null,
  });
});

commerceRouter.post("/payment-intents/:reference/attempts", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const reference = z.string().trim().min(4).max(60).parse(request.params.reference);
  const intent = found(
    await db.paymentIntent.findFirst({
      where: { publicReference: reference, order: { userId: session.actorId } },
      include: { order: true },
    }),
    "Payment reference not found.",
  );
  if (intent.status === "PAID") {
    throw new ApiError(409, "ALREADY_PAID", "This order is already paid.");
  }
  if (intent.order.orderStatus === "CANCELLED") {
    throw new ApiError(409, "ORDER_CANCELLED", "Cannot start payment for a cancelled order.");
  }
  if (intent.provider === "COD") {
    response.json({ provider: "COD", status: "PENDING", message: "Payment will be collected on delivery." });
    return;
  }
  if (!isRazorpayConfigured()) {
    throw new ApiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay credentials are not configured in this environment.");
  }

  let providerOrderId = intent.providerOrderId;
  if (!providerOrderId) {
    const rzpOrder = await createRazorpayOrder({
      amountMinor: intent.amountMinor,
      currency: intent.currency,
      receipt: intent.order.orderNumber,
    });
    providerOrderId = rzpOrder.id;
    await db.paymentIntent.update({
      where: { id: intent.id },
      data: { providerOrderId },
    });
  }

  response.json({
    provider: "RAZORPAY",
    keyId: razorpayKeyId(),
    providerOrderId,
    amountMinor: intent.amountMinor,
    currency: intent.currency,
    orderNumber: intent.order.orderNumber,
  });
});

const verifySchema = z
  .object({
    razorpayOrderId: z.string().min(4).max(80),
    razorpayPaymentId: z.string().min(4).max(80),
    razorpaySignature: z.string().min(16).max(160),
  })
  .strict();

commerceRouter.post("/payment-intents/:reference/verify", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const reference = z.string().trim().min(4).max(60).parse(request.params.reference);
  const data = verifySchema.parse(request.body);

  if (!isRazorpayConfigured()) {
    throw new ApiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay verification requires configured server credentials.");
  }

  const intent = found(
    await db.paymentIntent.findFirst({
      where: { publicReference: reference, order: { userId: session.actorId } },
      include: { order: { include: { items: { include: { reservation: true } } } } },
    }),
    "Payment reference not found.",
  );

  if (!intent.providerOrderId || intent.providerOrderId !== data.razorpayOrderId) {
    throw new ApiError(400, "ORDER_MISMATCH", "Payment order ID does not match this intent.");
  }
  if (!verifyRazorpayPaymentSignature({
    razorpayOrderId: data.razorpayOrderId,
    razorpayPaymentId: data.razorpayPaymentId,
    signature: data.razorpaySignature,
  })) {
    throw new ApiError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
  }

  // Always verify authoritative payment status and amount from Razorpay server-side.
  const remotePayment = await fetchRazorpayPayment(data.razorpayPaymentId);
  if (
    remotePayment.order_id !== intent.providerOrderId ||
    remotePayment.amount !== intent.amountMinor ||
    remotePayment.currency !== intent.currency ||
    remotePayment.status !== "captured"
  ) {
    throw new ApiError(409, "PAYMENT_NOT_CAPTURED", "Payment has not been verified as captured for the exact order amount.");
  }

  await db.$transaction(
    async (tx) => {
      await settleIntentPaid(tx, {
        intentId: intent.id,
        providerOrderId: data.razorpayOrderId,
        providerPaymentId: data.razorpayPaymentId,
        method: remotePayment.method ?? intent.order.paymentMethod,
        amountMinor: remotePayment.amount,
        currency: remotePayment.currency,
        actorId: session.actorId,
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  response.json({ status: "PAID", orderId: intent.orderId, requestId: randomUUID() });
});

export async function settleIntentPaid(
  tx: Prisma.TransactionClient,
  params: {
    intentId: string;
    providerOrderId: string;
    providerPaymentId: string;
    method: string;
    amountMinor: number;
    currency: string;
    actorId: string | null;
  },
) {
  const intent = await tx.paymentIntent.findUniqueOrThrow({
    where: { id: params.intentId },
    include: { order: { include: { items: { include: { reservation: true } } } } },
  });
  if (intent.status === "PAID") return;

  await tx.payment.upsert({
    where: { providerPaymentId: params.providerPaymentId },
    update: { status: "CAPTURED", verifiedAt: new Date() },
    create: {
      intentId: intent.id,
      provider: "RAZORPAY",
      providerOrderId: params.providerOrderId,
      providerPaymentId: params.providerPaymentId,
      method: params.method,
      amountMinor: params.amountMinor,
      currency: params.currency,
      status: "CAPTURED",
      verifiedAt: new Date(),
    },
  });

  await tx.paymentIntent.update({ where: { id: intent.id }, data: { status: "PAID" } });
  await tx.order.update({
    where: { id: intent.orderId },
    data: {
      paymentStatus: "PAID",
      orderStatus: intent.order.orderStatus === "PENDING_CONFIRMATION" ? "CONFIRMED" : intent.order.orderStatus,
    },
  });

  for (const item of intent.order.items) {
    if (item.reservation && item.reservation.status === "HELD") {
      await tx.inventoryReservation.update({
        where: { id: item.reservation.id },
        data: { status: "CONSUMED" },
      });
      await tx.inventory.update({
        where: { id: item.reservation.inventoryId },
        data: {
          onHand: { decrement: item.reservation.quantity },
          reserved: { decrement: item.reservation.quantity },
          version: { increment: 1 },
        },
      });
    }
  }

  await awardPurchaseCoins(tx, intent.orderId, params.actorId);
  await qualifyReferralForOrder(tx, intent.orderId, intent.order.userId, params.actorId);

  await tx.orderStatusEvent.create({
    data: {
      orderId: intent.orderId,
      actorId: params.actorId,
      previousStatus: intent.order.orderStatus,
      newStatus: intent.order.orderStatus === "PENDING_CONFIRMATION" ? "CONFIRMED" : intent.order.orderStatus,
      note: `Verified Razorpay payment (${params.providerPaymentId}).`,
    },
  });
}
