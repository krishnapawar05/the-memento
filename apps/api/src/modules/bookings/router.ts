import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db.js";
import { ApiError, found } from "../../http/errors.js";
import { getActiveSession, requireAuth, requireCsrf } from "../access/staff-session.js";
import { createRateLimit } from "../auth/rate-limit.js";
import { emailSchema } from "../auth/security.js";
import { createRazorpayOrder, fetchRazorpayPayment, isRazorpayConfigured, razorpayKeyId, verifyRazorpayPaymentSignature } from "../commerce/razorpay.js";
import { enqueueNotification } from "../notifications/service.js";
import { slug } from "../photography/public-router.js";
import {
  DEFAULT_SLOTS,
  advancePercent,
  ensureDefaultResource,
  generateBookingNumber,
  holdMinutes,
  isValidFutureOrTodayDate,
  releaseExpiredBookingHolds,
} from "./shared.js";

export const bookingsRouter = Router();

bookingsRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

const uuidSchema = z.string().uuid();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format.");
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM time format.");
const enquiryLimit = createRateLimit({ windowMs: 15 * 60_000, max: 12, keyPrefix: "enquiry" });

// --- Live Availability ---
bookingsRouter.get("/bookings/availability", async (request, response) => {
  const date = dateSchema.parse(request.query.date);
  if (!isValidFutureOrTodayDate(date)) {
    throw new ApiError(422, "INVALID_DATE", "Choose today or a valid future date.");
  }
  const serviceSlug = request.query.serviceSlug ? slug.parse(request.query.serviceSlug) : undefined;
  if (serviceSlug) {
    found(
      await db.photographyService.findFirst({ where: { slug: serviceSlug, status: "PUBLISHED" }, select: { id: true } }),
      "Photography service not found.",
    );
  }

  const data = await db.$transaction(async (tx) => {
    await releaseExpiredBookingHolds(tx);
    const resource = await ensureDefaultResource(tx);
    const [overrides, allocations] = await Promise.all([
      tx.bookingAvailability.findMany({ where: { resourceId: resource.id, slotDate: date } }),
      tx.bookingAllocation.findMany({
        where: { resourceId: resource.id, slotDate: date, status: { in: ["HELD", "CONFIRMED"] } },
      }),
    ]);

    const overrideMap = new Map(overrides.map((o) => [o.startTime, o]));
    const takenSet = new Set(allocations.map((a) => a.startTime));

    const slots = DEFAULT_SLOTS.map((slot) => {
      const ov = overrideMap.get(slot.startTime);
      const blocked = Boolean(ov?.isBlocked);
      const booked = takenSet.has(slot.startTime);
      return {
        startTime: slot.startTime,
        endTime: slot.endTime,
        label: slot.label,
        available: !blocked && !booked,
        reason: blocked ? (ov?.reason ?? "Unavailable") : booked ? "Already booked or held" : null,
      };
    });

    return {
      date,
      resourceId: resource.id,
      resourceName: resource.name,
      advancePercent: advancePercent(),
      holdMinutes: holdMinutes(),
      razorpayConfigured: isRazorpayConfigured(),
      slots,
    };
  });

  response.json(data);
});

// --- Public or signed-in booking enquiry ---
const enquirySchema = z
  .object({
    serviceSlug: slug.optional(),
    name: z.string().trim().min(2).max(120),
    email: emailSchema,
    phone: z.string().trim().max(24).optional(),
    preferredDate: dateSchema.optional(),
    message: z.string().trim().min(5).max(2000),
  })
  .strict();

bookingsRouter.post("/enquiries", enquiryLimit, async (request, response) => {
  const data = enquirySchema.parse(request.body);
  const session = await getActiveSession(request);
  const service = data.serviceSlug
    ? await db.photographyService.findFirst({ where: { slug: data.serviceSlug, status: "PUBLISHED" }, select: { id: true } })
    : null;

  const created = await db.bookingEnquiry.create({
    data: {
      userId: session?.actorId ?? null,
      serviceId: service?.id ?? null,
      name: data.name,
      email: data.email,
      phone: data.phone ?? null,
      preferredDate: data.preferredDate ?? null,
      message: data.message,
      status: "OPEN",
    },
    select: { id: true, status: true, createdAt: true },
  });

  response.status(201).json(created);
});

// --- Customer Booking Creation ---
const createBookingSchema = z
  .object({
    serviceSlug: slug,
    packageSlug: slug,
    addOnSlugs: z.array(slug).max(10).default([]),
    slotDate: dateSchema,
    startTime: timeSchema,
    eventLocation: z.string().trim().min(3).max(240),
    requirements: z.string().trim().max(2000).default(""),
    customerName: z.string().trim().min(2).max(120),
    customerEmail: emailSchema,
    customerPhone: z.string().trim().regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number."),
    paymentMode: z.enum(["ADVANCE", "FULL"]).default("ADVANCE"),
    referenceUploadIds: z.array(uuidSchema).max(5).default([]),
  })
  .strict();

bookingsRouter.post("/bookings", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const idempotencyKey = z.string().trim().min(8).max(120).parse(request.get("Idempotency-Key"));
  const data = createBookingSchema.parse(request.body);

  if (!isValidFutureOrTodayDate(data.slotDate)) {
    throw new ApiError(422, "INVALID_DATE", "Choose today or a valid future date.");
  }
  const slotDef = DEFAULT_SLOTS.find((s) => s.startTime === data.startTime);
  if (!slotDef) {
    throw new ApiError(422, "INVALID_SLOT", "Choose one of the studio's available time slots.");
  }

  let result;
  try {
    result = await db.$transaction(
      async (tx) => {
        const replay = await tx.booking.findUnique({ where: { idempotencyKey } });
        if (replay && replay.userId === session.actorId) {
          return { replayed: true, booking: replay };
        }

        await releaseExpiredBookingHolds(tx);
        const resource = await ensureDefaultResource(tx);

        const blocked = await tx.bookingAvailability.findUnique({
          where: { resourceId_slotDate_startTime: { resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime } },
        });
        if (blocked?.isBlocked) {
          throw new ApiError(409, "SLOT_BLOCKED", blocked.reason ?? "This date and time slot is unavailable.");
        }

        const existingAlloc = await tx.bookingAllocation.findFirst({
          where: { resourceId: resource.id, slotDate: data.slotDate, startTime: slotDef.startTime, status: { in: ["HELD", "CONFIRMED"] } },
        });
        if (existingAlloc) {
          throw new ApiError(409, "SLOT_UNAVAILABLE", "This time slot is already booked or held. Please choose another slot.");
        }

        const service = found(
          await tx.photographyService.findFirst({
            where: { slug: data.serviceSlug, status: "PUBLISHED" },
            include: {
              packages: { where: { slug: data.packageSlug, status: "PUBLISHED" } },
              addOns: { where: { slug: { in: data.addOnSlugs }, status: "PUBLISHED" } },
            },
          }),
          "Photography service not found.",
        );
        const pkg = service.packages[0];
        if (!pkg) throw new ApiError(404, "PACKAGE_NOT_FOUND", "Selected package was not found.");

        // Validate reference upload ownership.
        if (data.referenceUploadIds.length > 0) {
          const owned = await tx.customerUpload.count({
            where: { id: { in: data.referenceUploadIds }, userId: session.actorId, validationStatus: "READY" },
          });
          if (owned !== data.referenceUploadIds.length) {
            throw new ApiError(422, "INVALID_UPLOAD", "One or more reference uploads could not be verified.");
          }
        }

        const pkgPrice = pkg.amountMinor ?? 0;
        const addOnsTotal = service.addOns.reduce((sum, a) => sum + (a.amountMinor ?? 0), 0);
        const subtotalMinor = pkgPrice + addOnsTotal;
        const totalMinor = subtotalMinor;
        const pct = advancePercent();
        const advanceDueMinor =
          data.paymentMode === "FULL" ? totalMinor : Math.round((totalMinor * pct) / 100);
        const expiresAt = new Date(Date.now() + holdMinutes() * 60_000);
        const currency = pkg.currency ?? "INR";

        const created = await tx.booking.create({
          data: {
            bookingNumber: generateBookingNumber(),
            userId: session.actorId,
            serviceId: service.id,
            packageId: pkg.id,
            resourceId: resource.id,
            slotDate: data.slotDate,
            startTime: slotDef.startTime,
            endTime: slotDef.endTime,
            eventLocation: data.eventLocation,
            requirements: data.requirements,
            customerName: data.customerName,
            customerEmail: data.customerEmail,
            customerPhone: data.customerPhone,
            source: "ONLINE",
            // When online gateway keys are absent, hold for studio approval rather than pretending paid.
            bookingStatus: isRazorpayConfigured() && totalMinor > 0 ? "PENDING_HOLD" : "PENDING_APPROVAL",
            paymentMode: data.paymentMode,
            paymentStatus: "PENDING",
            packageSnapshot: {
              slug: pkg.slug,
              title: pkg.title,
              amountMinor: pkg.amountMinor,
              currency: pkg.currency,
              durationMinutes: pkg.durationMinutes,
              features: pkg.features,
              fixture: pkg.fixture,
            },
            addOnsSnapshot: service.addOns.map((a) => ({
              slug: a.slug,
              title: a.title,
              amountMinor: a.amountMinor,
              currency: a.currency,
            })),
            referenceUploadIds: data.referenceUploadIds,
            subtotalMinor,
            advanceDueMinor,
            totalMinor,
            paidMinor: 0,
            currency,
            holdExpiresAt: isRazorpayConfigured() && totalMinor > 0 ? expiresAt : null,
            idempotencyKey,
          },
        });

        await tx.bookingAllocation.create({
          data: {
            bookingId: created.id,
            resourceId: resource.id,
            slotDate: data.slotDate,
            startTime: slotDef.startTime,
            endTime: slotDef.endTime,
            status: "HELD",
            expiresAt: isRazorpayConfigured() && totalMinor > 0 ? expiresAt : null,
          },
        });

        // Notify customer (idempotent; EMAIL honestly stays PENDING_PROVIDER until provider is configured).
        await enqueueNotification(tx, {
          userId: session.actorId,
          recipient: data.customerEmail,
          template: "booking_confirmation",
          channel: "IN_APP",
          vars: { bookingNumber: created.bookingNumber, date: created.slotDate, slot: slotDef.label },
          idempotencyKey: `booking-created:${created.id}:customer:IN_APP`,
        });
        await enqueueNotification(tx, {
          userId: session.actorId,
          recipient: data.customerEmail,
          template: "booking_confirmation",
          channel: "EMAIL",
          vars: { bookingNumber: created.bookingNumber, date: created.slotDate, slot: slotDef.label },
          idempotencyKey: `booking-created:${created.id}:customer:EMAIL`,
        });

        return { replayed: false, booking: created };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
      throw new ApiError(409, "SLOT_UNAVAILABLE", "This time slot was just reserved by another booking. Please pick another slot.");
    }
    throw error;
  }

  response.status(result.replayed ? 200 : 201).json({
    ...result.booking,
    replayed: result.replayed,
    razorpayConfigured: isRazorpayConfigured(),
  });
});

// --- Customer My Bookings ---
bookingsRouter.get("/bookings", async (request, response) => {
  const session = await requireAuth(request);
  const items = await db.booking.findMany({
    where: { userId: session.actorId },
    orderBy: [{ slotDate: "asc" }, { startTime: "asc" }],
    include: {
      service: { select: { slug: true, title: true } },
      package: { select: { slug: true, title: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  response.json({ items, today: new Date().toISOString().slice(0, 10) });
});

bookingsRouter.get("/bookings/:id", async (request, response) => {
  const session = await requireAuth(request);
  const booking = found(
    await db.booking.findFirst({
      where: { id: uuidSchema.parse(request.params.id), userId: session.actorId },
      include: {
        service: { select: { slug: true, title: true } },
        package: { select: { slug: true, title: true } },
        resource: { select: { name: true } },
        payments: { orderBy: { createdAt: "desc" } },
      },
    }),
    "Booking not found.",
  );
  response.json({ ...booking, razorpayConfigured: isRazorpayConfigured() });
});

bookingsRouter.post("/bookings/:id/payment-order", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const booking = found(
    await db.booking.findFirst({ where: { id: uuidSchema.parse(request.params.id), userId: session.actorId } }),
    "Booking not found.",
  );
  if (!isRazorpayConfigured()) {
    throw new ApiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay credentials are not configured in this environment.");
  }
  const amountDue = booking.paymentMode === "FULL" ? booking.totalMinor - booking.paidMinor : Math.max(0, booking.advanceDueMinor - booking.paidMinor);
  if (amountDue <= 0) throw new ApiError(409, "NOTHING_DUE", "No balance is currently due for this booking.");

  const order = await createRazorpayOrder({ amountMinor: amountDue, currency: booking.currency, receipt: booking.bookingNumber });
  await db.booking.update({ where: { id: booking.id }, data: { providerOrderId: order.id } });
  response.json({ keyId: razorpayKeyId(), providerOrderId: order.id, amountMinor: amountDue, currency: booking.currency });
});

bookingsRouter.post("/bookings/:id/verify-payment", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  if (!isRazorpayConfigured()) {
    throw new ApiError(503, "GATEWAY_NOT_CONFIGURED", "Razorpay verification requires configured server credentials.");
  }
  const data = z
    .object({ razorpayOrderId: z.string(), razorpayPaymentId: z.string(), razorpaySignature: z.string() })
    .strict()
    .parse(request.body);
  const booking = found(
    await db.booking.findFirst({ where: { id: uuidSchema.parse(request.params.id), userId: session.actorId } }),
    "Booking not found.",
  );
  if (!booking.providerOrderId || booking.providerOrderId !== data.razorpayOrderId) {
    throw new ApiError(400, "ORDER_MISMATCH", "Payment order ID does not match this booking.");
  }
  if (!verifyRazorpayPaymentSignature({ razorpayOrderId: data.razorpayOrderId, razorpayPaymentId: data.razorpayPaymentId, signature: data.razorpaySignature })) {
    throw new ApiError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
  }
  const remote = await fetchRazorpayPayment(data.razorpayPaymentId);
  if (remote.status !== "captured" || remote.order_id !== booking.providerOrderId) {
    throw new ApiError(409, "PAYMENT_NOT_CAPTURED", "Payment could not be verified as captured.");
  }

  const updated = await db.$transaction(async (tx) => {
    await tx.bookingPayment.create({
      data: {
        bookingId: booking.id,
        kind: "PAYMENT",
        provider: "RAZORPAY",
        providerPaymentId: remote.id,
        amountMinor: remote.amount,
        currency: remote.currency,
        status: "CAPTURED",
        note: "Verified booking payment",
      },
    });
    const paidMinor = booking.paidMinor + remote.amount;
    const isFull = paidMinor >= booking.totalMinor;
    await tx.bookingAllocation.updateMany({ where: { bookingId: booking.id }, data: { status: "CONFIRMED", expiresAt: null } });
    return tx.booking.update({
      where: { id: booking.id },
      data: { paidMinor, paymentStatus: isFull ? "PAID" : "PENDING", bookingStatus: "CONFIRMED", holdExpiresAt: null },
    });
  });

  response.json(updated);
});

bookingsRouter.post("/bookings/:id/cancel", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const bookingId = uuidSchema.parse(request.params.id);

  const cancelled = await db.$transaction(async (tx) => {
    const booking = found(
      await tx.booking.findFirst({ where: { id: bookingId, userId: session.actorId } }),
      "Booking not found.",
    );
    if (!["PENDING_HOLD", "PENDING_APPROVAL", "CONFIRMED"].includes(booking.bookingStatus)) {
      throw new ApiError(409, "CANCEL_NOT_ALLOWED", "This booking can no longer be cancelled online.");
    }
    await tx.bookingAllocation.updateMany({
      where: { bookingId: booking.id },
      data: { status: "RELEASED" },
    });
    return tx.booking.update({ where: { id: booking.id }, data: { bookingStatus: "CANCELLED" } });
  });

  response.json(cancelled);
});

bookingsRouter.post("/bookings/:id/reschedule", async (request, response) => {
  const session = await requireAuth(request);
  requireCsrf(request, session);
  const bookingId = uuidSchema.parse(request.params.id);
  const { slotDate, startTime } = z.object({ slotDate: dateSchema, startTime: timeSchema }).strict().parse(request.body);

  if (!isValidFutureOrTodayDate(slotDate)) {
    throw new ApiError(422, "INVALID_DATE", "Choose today or a valid future date.");
  }
  const slotDef = DEFAULT_SLOTS.find((s) => s.startTime === startTime);
  if (!slotDef) throw new ApiError(422, "INVALID_SLOT", "Choose a valid studio time slot.");

  let updated;
  try {
    updated = await db.$transaction(
      async (tx) => {
        await releaseExpiredBookingHolds(tx);
        const booking = found(
          await tx.booking.findFirst({ where: { id: bookingId, userId: session.actorId } }),
          "Booking not found.",
        );
        if (!["PENDING_HOLD", "PENDING_APPROVAL", "CONFIRMED"].includes(booking.bookingStatus)) {
          throw new ApiError(409, "RESCHEDULE_NOT_ALLOWED", "This booking cannot be rescheduled.");
        }
        const blocked = await tx.bookingAvailability.findUnique({
          where: { resourceId_slotDate_startTime: { resourceId: booking.resourceId, slotDate, startTime: slotDef.startTime } },
        });
        if (blocked?.isBlocked) throw new ApiError(409, "SLOT_BLOCKED", blocked.reason ?? "Selected date/slot is unavailable.");

        const conflict = await tx.bookingAllocation.findFirst({
          where: {
            resourceId: booking.resourceId,
            slotDate,
            startTime: slotDef.startTime,
            status: { in: ["HELD", "CONFIRMED"] },
            bookingId: { not: booking.id },
          },
        });
        if (conflict) {
          throw new ApiError(409, "SLOT_UNAVAILABLE", "The requested reschedule slot is already taken.");
        }

        await tx.bookingAllocation.update({
          where: { bookingId: booking.id },
          data: { slotDate, startTime: slotDef.startTime, endTime: slotDef.endTime },
        });
        return tx.booking.update({
          where: { id: booking.id },
          data: { slotDate, startTime: slotDef.startTime, endTime: slotDef.endTime },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) {
      throw new ApiError(409, "SLOT_UNAVAILABLE", "The requested reschedule slot is already taken.");
    }
    throw error;
  }

  response.json(updated);
});
