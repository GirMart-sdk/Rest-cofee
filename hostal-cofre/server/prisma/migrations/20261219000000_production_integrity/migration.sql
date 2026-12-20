-- Exact monetary storage. This migration never marks historical orders as paid.
-- Resolve duplicate receipts/payment IDs and multiple open shifts before applying.
ALTER TABLE "MenuItem" ALTER COLUMN "price" TYPE DECIMAL(14,2) USING ROUND("price"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "total" TYPE DECIMAL(14,2) USING ROUND("total"::numeric, 2);
ALTER TABLE "Order" ALTER COLUMN "deliveryFee" TYPE DECIMAL(14,2) USING ROUND("deliveryFee"::numeric, 2);
ALTER TABLE "OrderItem" ALTER COLUMN "price" TYPE DECIMAL(14,2) USING ROUND("price"::numeric, 2);
ALTER TABLE "Shift" ALTER COLUMN "openingCash" TYPE DECIMAL(14,2) USING ROUND("openingCash"::numeric, 2);
ALTER TABLE "Shift" ALTER COLUMN "closingCash" TYPE DECIMAL(14,2) USING ROUND("closingCash"::numeric, 2);
ALTER TABLE "Shift" ALTER COLUMN "totalSales" TYPE DECIMAL(14,2) USING ROUND("totalSales"::numeric, 2);
ALTER TABLE "Shift" ALTER COLUMN "cashReceived" TYPE DECIMAL(14,2) USING ROUND("cashReceived"::numeric, 2);
ALTER TABLE "Shift" ALTER COLUMN "digitalTotal" TYPE DECIMAL(14,2) USING ROUND("digitalTotal"::numeric, 2);
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT, ADD COLUMN "requestHash" TEXT, ADD COLUMN "paidAt" TIMESTAMP(3), ADD COLUMN "collectionShiftId" TEXT;
-- Existing paid records have no reliable collection time; use updatedAt once.
UPDATE "Order" SET "paidAt" = "updatedAt", "collectionShiftId" = "shiftId" WHERE "paymentStatus" = 'paid';
CREATE UNIQUE INDEX "Order_receiptNumber_key" ON "Order"("receiptNumber");
CREATE UNIQUE INDEX "Order_paymentId_key" ON "Order"("paymentId");
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");
CREATE INDEX "Order_paidAt_idx" ON "Order"("paidAt");
CREATE INDEX "Order_collectionShiftId_idx" ON "Order"("collectionShiftId");
CREATE UNIQUE INDEX "Shift_single_open" ON "Shift" ((1)) WHERE "status" = 'open';
CREATE TABLE "PaymentEvent" (
 "id" TEXT NOT NULL PRIMARY KEY, "transactionId" TEXT NOT NULL, "status" TEXT NOT NULL,
 "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PaymentEvent_transactionId_idx" ON "PaymentEvent"("transactionId");
CREATE TABLE "PasswordReset" (
 "id" TEXT NOT NULL PRIMARY KEY, "tokenHash" TEXT NOT NULL, "userId" TEXT NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL, "usedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");
CREATE INDEX "PasswordReset_userId_idx" ON "PasswordReset"("userId");

ALTER TABLE "PaymentEvent" ADD COLUMN "needsReview" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "reason" TEXT;
CREATE TABLE "PaymentAttempt" (
 "id" TEXT NOT NULL PRIMARY KEY, "orderId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING',
 "paymentId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PaymentAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PaymentAttempt_paymentId_key" ON "PaymentAttempt"("paymentId");
CREATE INDEX "PaymentAttempt_orderId_idx" ON "PaymentAttempt"("orderId");
