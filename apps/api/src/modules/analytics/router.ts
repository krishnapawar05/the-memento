import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { requirePermission } from "../access/staff-session.js";
import { ROLE_CODES } from "../auth/roles.js";
import { getRewardConfig } from "../rewards/ledger.js";

export const analyticsRouter = Router();

analyticsRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const rangeSchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? "'" + raw : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

// All 9 PRD analytics modules using real PostgreSQL aggregates and ZERO private customer PII.
analyticsRouter.get("/analytics/full", async (request, response) => {
  await requirePermission(request, "payments.read");
  const { from, to } = rangeSchema.parse(request.query);
  const dateFilter = from || to ? { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } : undefined;

  const [
    salesAgg,
    refundAgg,
    discountAgg,
    newCustomers,
    verifiedCustomers,
    productPerf,
    cartsCount,
    ordersCount,
    paidOrdersCount,
    couponPerf,
    walletLiability,
    coinTotals,
    rewardCfg,
    bookingsTotal,
    bookingsByStatus,
    aiByStatus,
    adminByModule,
  ] = await Promise.all([
    db.order.aggregate({ where: { paymentStatus: "PAID", ...(dateFilter ? { createdAt: dateFilter } : {}) }, _sum: { totalMinor: true }, _count: true }),
    db.refund.aggregate({ where: { status: { in: ["REQUESTED", "PROCESSING", "COMPLETED"] }, ...(dateFilter ? { createdAt: dateFilter } : {}) }, _sum: { amountMinor: true }, _count: true }),
    db.order.aggregate({ where: { orderStatus: { not: "CANCELLED" }, ...(dateFilter ? { createdAt: dateFilter } : {}) }, _sum: { discountMinor: true, coinDiscountMinor: true } }),
    db.user.count({ where: { roles: { some: { role: { code: ROLE_CODES.CUSTOMER } } }, ...(dateFilter ? { createdAt: dateFilter } : {}) } }),
    db.user.count({ where: { roles: { some: { role: { code: ROLE_CODES.CUSTOMER } } }, emailVerifiedAt: { not: null }, ...(dateFilter ? { createdAt: dateFilter } : {}) } }),
    db.orderItem.groupBy({
      by: ["productName"],
      where: dateFilter ? { createdAt: dateFilter } : undefined,
      _sum: { quantity: true, lineSubtotalMinor: true },
      orderBy: { _sum: { lineSubtotalMinor: "desc" } },
      take: 10,
    }),
    db.cart.count({ where: dateFilter ? { createdAt: dateFilter } : undefined }),
    db.order.count({ where: dateFilter ? { createdAt: dateFilter } : undefined }),
    db.order.count({ where: { paymentStatus: "PAID", ...(dateFilter ? { createdAt: dateFilter } : {}) } }),
    db.promotionRedemption.groupBy({
      by: ["offerId"],
      where: { status: "APPLIED", ...(dateFilter ? { createdAt: dateFilter } : {}) },
      _count: true,
      _sum: { discountMinor: true },
    }),
    db.coinWallet.aggregate({ _sum: { balance: true, totalEarned: true, totalRedeemed: true, totalExpired: true } }),
    db.coinTransaction.groupBy({
      by: ["type"],
      where: dateFilter ? { createdAt: dateFilter } : undefined,
      _sum: { amount: true },
      _count: true,
    }),
    db.$transaction((tx) => getRewardConfig(tx)),
    db.booking.count({ where: dateFilter ? { createdAt: dateFilter } : undefined }),
    db.booking.groupBy({ by: ["bookingStatus"], where: dateFilter ? { createdAt: dateFilter } : undefined, _count: true }),
    db.aiGenerationRequest.groupBy({ by: ["status", "operation"], where: dateFilter ? { createdAt: dateFilter } : undefined, _count: true }),
    db.adminActivityLog.groupBy({ by: ["module"], where: dateFilter ? { createdAt: dateFilter } : undefined, _count: true, orderBy: { _count: { module: "desc" } }, take: 10 }),
  ]);

  const paidRevenue = salesAgg._sum.totalMinor ?? 0;
  const refundTotal = refundAgg._sum.amountMinor ?? 0;
  const paidOrders = salesAgg._count;
  const outstandingCoins = walletLiability._sum.balance ?? 0;

  response.json({
    range: { from: from ?? null, to: to ?? null },
    sales: {
      paidOrders,
      grossRevenueMinor: paidRevenue,
      refundsMinor: refundTotal,
      netRevenueMinor: Math.max(0, paidRevenue - refundTotal),
      averageOrderValueMinor: paidOrders > 0 ? Math.round(paidRevenue / paidOrders) : 0,
      couponDiscountsMinor: discountAgg._sum.discountMinor ?? 0,
      coinDiscountsMinor: discountAgg._sum.coinDiscountMinor ?? 0,
    },
    customerAcquisition: { newCustomers, verifiedCustomers },
    productPerformance: productPerf.map((p) => ({ name: p.productName, quantity: p._sum.quantity ?? 0, revenueMinor: p._sum.lineSubtotalMinor ?? 0 })),
    conversion: {
      cartsCreated: cartsCount,
      ordersPlaced: ordersCount,
      ordersPaid: paidOrdersCount,
      cartToOrderRatePct: cartsCount > 0 ? Number(((ordersCount / cartsCount) * 100).toFixed(1)) : 0,
      orderToPaidRatePct: ordersCount > 0 ? Number(((paidOrdersCount / ordersCount) * 100).toFixed(1)) : 0,
    },
    couponPerformance: couponPerf.map((c) => ({ offerId: c.offerId, redemptions: c._count, totalDiscountMinor: c._sum.discountMinor ?? 0 })),
    coinLiability: {
      outstandingCoins,
      estimatedLiabilityMinor: outstandingCoins * rewardCfg.coinValueMinor,
      totalEarned: walletLiability._sum.totalEarned ?? 0,
      totalRedeemed: walletLiability._sum.totalRedeemed ?? 0,
      totalExpired: walletLiability._sum.totalExpired ?? 0,
      byType: coinTotals.map((t) => ({ type: t.type, count: t._count, amount: t._sum.amount ?? 0 })),
    },
    bookings: {
      total: bookingsTotal,
      byStatus: bookingsByStatus.map((b) => ({ status: b.bookingStatus, count: b._count })),
    },
    aiUsage: aiByStatus.map((a) => ({ status: a.status, operation: a.operation, count: a._count })),
    adminActivity: adminByModule.map((a) => ({ module: a.module, count: a._count })),
  });
});

analyticsRouter.get("/analytics/export", async (request, response) => {
  await requirePermission(request, "payments.read");
  const products = await db.orderItem.groupBy({
    by: ["productName"],
    _sum: { quantity: true, lineSubtotalMinor: true },
    orderBy: { _sum: { lineSubtotalMinor: "desc" } },
    take: 50,
  });
  const lines = [
    ["Product", "Units Sold", "Revenue (INR minor)"].map(csvCell).join(","),
    ...products.map((p) => [p.productName, p._sum.quantity ?? 0, p._sum.lineSubtotalMinor ?? 0].map(csvCell).join(",")),
  ];
  response
    .set("Content-Type", "text/csv; charset=utf-8")
    .set("Content-Disposition", 'attachment; filename="memento-analytics-report.csv"')
    .set("X-Content-Type-Options", "nosniff")
    .send(lines.join("\n"));
});
