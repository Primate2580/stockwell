ALTER TYPE "BusinessType" ADD VALUE 'PRINTING_PRESS';

CREATE TYPE "PlatformRole" AS ENUM ('ADMIN', 'SUPPORT');

CREATE TYPE "PlanTier" AS ENUM ('SINGLE', 'GROWTH', 'UNLIMITED');

CREATE TYPE "BillingInterval" AS ENUM ('MONTHLY', 'YEARLY');

CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE');

CREATE TYPE "BillingPaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED');

CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'ANSWERED', 'CLOSED');

CREATE TYPE "PaperMovementType" AS ENUM ('OPENING', 'SUPPLY', 'USAGE', 'COUNT');

ALTER TABLE "users" ADD COLUMN "platformRole" "PlatformRole";

ALTER TABLE "businesses" ADD COLUMN "suspendedAt" TIMESTAMPTZ(3);

CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "plan" "PlanTier" NOT NULL DEFAULT 'GROWTH',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
    "currentPeriodEnd" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "billing_payments" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "plan" "PlanTier" NOT NULL,
    "interval" "BillingInterval" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "status" "BillingPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMPTZ(3),
    CONSTRAINT "billing_payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "support_tickets" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "support_messages" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "fromPlatform" BOOLEAN NOT NULL DEFAULT false,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "paper_stocks" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gsm" INTEGER NOT NULL,
    "size" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "sheetsPerReam" INTEGER NOT NULL DEFAULT 500,
    "reams" INTEGER NOT NULL DEFAULT 0,
    "lowAt" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "paper_stocks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "paper_movements" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "type" "PaperMovementType" NOT NULL,
    "delta" INTEGER NOT NULL,
    "after" INTEGER NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "paper_movements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "subscriptions_businessId_key" ON "subscriptions"("businessId");

CREATE UNIQUE INDEX "billing_payments_reference_key" ON "billing_payments"("reference");

CREATE INDEX "billing_payments_businessId_createdAt_idx" ON "billing_payments"("businessId", "createdAt");

CREATE INDEX "billing_payments_status_paidAt_idx" ON "billing_payments"("status", "paidAt");

CREATE INDEX "support_tickets_businessId_updatedAt_idx" ON "support_tickets"("businessId", "updatedAt");

CREATE INDEX "support_tickets_status_updatedAt_idx" ON "support_tickets"("status", "updatedAt");

CREATE UNIQUE INDEX "support_tickets_id_businessId_key" ON "support_tickets"("id", "businessId");

CREATE INDEX "support_messages_ticketId_createdAt_idx" ON "support_messages"("ticketId", "createdAt");

CREATE UNIQUE INDEX "paper_stocks_businessId_branchId_gsm_size_label_key" ON "paper_stocks"("businessId", "branchId", "gsm", "size", "label");

CREATE UNIQUE INDEX "paper_stocks_id_businessId_key" ON "paper_stocks"("id", "businessId");

CREATE INDEX "paper_movements_businessId_createdAt_idx" ON "paper_movements"("businessId", "createdAt");

ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "paper_stocks" ADD CONSTRAINT "paper_stocks_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "support_messages" ADD CONSTRAINT "support_messages_ticketId_businessId_fkey" FOREIGN KEY ("ticketId", "businessId") REFERENCES "support_tickets"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "paper_stocks" ADD CONSTRAINT "paper_stocks_branchId_businessId_fkey" FOREIGN KEY ("branchId", "businessId") REFERENCES "branches"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "paper_movements" ADD CONSTRAINT "paper_movements_paperId_businessId_fkey" FOREIGN KEY ("paperId", "businessId") REFERENCES "paper_stocks"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

-- Businesses that existed before subscriptions start a 30-day trial from today.
INSERT INTO "subscriptions" ("id", "businessId", "plan", "status", "currentPeriodEnd", "createdAt", "updatedAt")
SELECT 'sub_' || "id", "id", 'GROWTH', 'TRIAL', CURRENT_TIMESTAMP + INTERVAL '30 days', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM "businesses";
