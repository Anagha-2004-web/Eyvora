-- =====================================================================
-- EYVORA — V4: order payment/tracking extensions (ADDITIVE)
-- Adds payment state, courier tracking and cancellation metadata.
-- Extends the payment_method enum with values (superset; no data loss).
-- Does NOT change order totals, existing statuses, or any order row.
-- Run once, after V3 and a fresh backup.
-- =====================================================================

ALTER TABLE `orders`
  MODIFY COLUMN `payment_method`
    enum('card','cod','wallet','bank_transfer','upi','netbanking','razorpay')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  ADD COLUMN `payment_status` enum('unpaid','paid','failed','refunded')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unpaid'
    AFTER `payment_method`,
  ADD COLUMN `tracking_number` varchar(80)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `status`,
  ADD COLUMN `carrier` varchar(60)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `tracking_number`,
  ADD COLUMN `cancelled_at` timestamp NULL DEFAULT NULL AFTER `delivered_at`,
  ADD COLUMN `cancellation_reason` varchar(255)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `cancelled_at`,
  ADD KEY `idx_orders_status_date` (`status`,`order_date`),
  ADD KEY `idx_orders_payment_status` (`payment_status`);

-- Notes:
-- * payment_method keeps all four original values; upi/netbanking/razorpay
--   are appended so the stored value can match Razorpay's actual method.
-- * payment_status is separate from fulfilment status:
--     online  -> 'unpaid' until verified, then 'paid'
--     COD     -> 'unpaid' until collected (admin action)
--     failed  -> 'failed'; successful refund -> 'refunded'
-- * tracking_number/carrier are admin-entered; no fake tracking data.
-- * Existing orders (currently 0) would receive 'unpaid' by default.
-- * Existing status enum is NOT modified; 'cancelled' already exists.

-- Post-migration verification:
-- SHOW CREATE TABLE orders;
-- SELECT COUNT(*) AS orders, SUM(payment_status='paid') AS paid FROM orders;
