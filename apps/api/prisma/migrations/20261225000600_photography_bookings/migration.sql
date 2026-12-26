-- CreateEnums
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_HOLD', 'PENDING_APPROVAL', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED');
CREATE TYPE "BookingPaymentMode" AS ENUM ('ADVANCE', 'FULL');
CREATE TYPE "BookingSource" AS ENUM ('ONLINE', 'OFFLINE');
CREATE TYPE "AllocationStatus" AS ENUM ('HELD', 'CONFIRMED', 'RELEASED');
CREATE TYPE "EnquiryStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'CLOSED');

CREATE TABLE "BookingResource" (
  "id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingResource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingAvailability" (
  "id" UUID NOT NULL,
  "resourceId" UUID NOT NULL,
  "slotDate" CHAR(10) NOT NULL,
  "startTime" CHAR(5) NOT NULL,
  "endTime" CHAR(5) NOT NULL,
  "isBlocked" BOOLEAN NOT NULL DEFAULT false,
  "reason" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingAvailability_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Booking" (
  "id" UUID NOT NULL,
  "bookingNumber" TEXT NOT NULL,
  "userId" UUID,
  "serviceId" UUID NOT NULL,
  "packageId" UUID NOT NULL,
  "resourceId" UUID NOT NULL,
  "slotDate" CHAR(10) NOT NULL,
  "startTime" CHAR(5) NOT NULL,
  "endTime" CHAR(5) NOT NULL,
  "eventLocation" TEXT NOT NULL,
  "requirements" TEXT NOT NULL DEFAULT '',
  "customerName" TEXT NOT NULL,
  "customerEmail" TEXT NOT NULL,
  "customerPhone" TEXT NOT NULL,
  "source" "BookingSource" NOT NULL DEFAULT 'ONLINE',
  "bookingStatus" "BookingStatus" NOT NULL DEFAULT 'PENDING_HOLD',
  "paymentMode" "BookingPaymentMode" NOT NULL DEFAULT 'ADVANCE',
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "packageSnapshot" JSONB NOT NULL,
  "addOnsSnapshot" JSONB NOT NULL,
  "referenceUploadIds" TEXT[],
  "subtotalMinor" INTEGER NOT NULL,
  "advanceDueMinor" INTEGER NOT NULL,
  "totalMinor" INTEGER NOT NULL,
  "paidMinor" INTEGER NOT NULL DEFAULT 0,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "holdExpiresAt" TIMESTAMPTZ(3),
  "idempotencyKey" TEXT NOT NULL,
  "providerOrderId" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingAllocation" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "resourceId" UUID NOT NULL,
  "slotDate" CHAR(10) NOT NULL,
  "startTime" CHAR(5) NOT NULL,
  "endTime" CHAR(5) NOT NULL,
  "status" "AllocationStatus" NOT NULL DEFAULT 'HELD',
  "expiresAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "BookingAllocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingPayment" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "kind" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "providerPaymentId" TEXT,
  "amountMinor" INTEGER NOT NULL,
  "currency" CHAR(3) NOT NULL DEFAULT 'INR',
  "status" TEXT NOT NULL,
  "note" TEXT,
  "recordedById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BookingPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingEnquiry" (
  "id" UUID NOT NULL,
  "userId" UUID,
  "serviceId" UUID,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "preferredDate" CHAR(10),
  "message" TEXT NOT NULL,
  "status" "EnquiryStatus" NOT NULL DEFAULT 'OPEN',
  "staffNote" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "BookingEnquiry_pkey" PRIMARY KEY ("id")
);

-- Indexes & Uniques
CREATE UNIQUE INDEX "BookingResource_code_key" ON "BookingResource"("code");
CREATE UNIQUE INDEX "BookingAvailability_resourceId_slotDate_startTime_key" ON "BookingAvailability"("resourceId", "slotDate", "startTime");
CREATE INDEX "BookingAvailability_slotDate_isBlocked_idx" ON "BookingAvailability"("slotDate", "isBlocked");

CREATE UNIQUE INDEX "Booking_bookingNumber_key" ON "Booking"("bookingNumber");
CREATE UNIQUE INDEX "Booking_idempotencyKey_key" ON "Booking"("idempotencyKey");
CREATE UNIQUE INDEX "Booking_providerOrderId_key" ON "Booking"("providerOrderId");
CREATE INDEX "Booking_userId_createdAt_idx" ON "Booking"("userId", "createdAt");
CREATE INDEX "Booking_slotDate_bookingStatus_idx" ON "Booking"("slotDate", "bookingStatus");
CREATE INDEX "Booking_bookingStatus_holdExpiresAt_idx" ON "Booking"("bookingStatus", "holdExpiresAt");

CREATE UNIQUE INDEX "BookingAllocation_bookingId_key" ON "BookingAllocation"("bookingId");
CREATE INDEX "BookingAllocation_resourceId_slotDate_status_idx" ON "BookingAllocation"("resourceId", "slotDate", "status");
CREATE INDEX "BookingAllocation_status_expiresAt_idx" ON "BookingAllocation"("status", "expiresAt");
-- Database-enforced double-booking prevention: at most one active HELD/CONFIRMED booking per resource+date+slot.
CREATE UNIQUE INDEX "BookingAllocation_no_double_booking"
  ON "BookingAllocation"("resourceId", "slotDate", "startTime")
  WHERE "status" IN ('HELD', 'CONFIRMED');

CREATE UNIQUE INDEX "BookingPayment_providerPaymentId_key" ON "BookingPayment"("providerPaymentId");
CREATE INDEX "BookingPayment_bookingId_createdAt_idx" ON "BookingPayment"("bookingId", "createdAt");
CREATE INDEX "BookingEnquiry_status_createdAt_idx" ON "BookingEnquiry"("status", "createdAt");

-- Foreign Keys
ALTER TABLE "BookingAvailability" ADD CONSTRAINT "BookingAvailability_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "BookingResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ServicePackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "BookingResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingAllocation" ADD CONSTRAINT "BookingAllocation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingAllocation" ADD CONSTRAINT "BookingAllocation_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "BookingResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingPayment" ADD CONSTRAINT "BookingPayment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingEnquiry" ADD CONSTRAINT "BookingEnquiry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BookingEnquiry" ADD CONSTRAINT "BookingEnquiry_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PhotographyService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Check constraints
ALTER TABLE "BookingAvailability" ADD CONSTRAINT "avail_valid_date_time"
  CHECK ("slotDate" ~ '^\d{4}-\d{2}-\d{2}$' AND "startTime" ~ '^\d{2}:\d{2}$' AND "endTime" ~ '^\d{2}:\d{2}$' AND "endTime" > "startTime");
ALTER TABLE "Booking" ADD CONSTRAINT "booking_valid_amounts"
  CHECK ("subtotalMinor" >= 0 AND "advanceDueMinor" >= 0 AND "totalMinor" >= 0 AND "paidMinor" >= 0 AND "advanceDueMinor" <= "totalMinor");
ALTER TABLE "Booking" ADD CONSTRAINT "booking_valid_slot"
  CHECK ("slotDate" ~ '^\d{4}-\d{2}-\d{2}$' AND "startTime" ~ '^\d{2}:\d{2}$' AND "endTime" ~ '^\d{2}:\d{2}$' AND "endTime" > "startTime");
ALTER TABLE "BookingPayment" ADD CONSTRAINT "booking_payment_positive" CHECK ("amountMinor" > 0);
ALTER TABLE "BookingPayment" ADD CONSTRAINT "booking_payment_kind" CHECK ("kind" IN ('PAYMENT', 'REFUND'));
