-- =====================================================================
-- EYVORA — V3: payment_transactions (ADDITIVE)
-- Secure Razorpay transaction ledger with idempotency constraints.
-- No existing table is modified.
-- Run once, after V2 and a fresh backup.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `payment_transactions` (
  `txn_id` bigint NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `order_id` int DEFAULT NULL,
  `provider` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'razorpay',
  `razorpay_order_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `razorpay_payment_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `razorpay_signature` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` varchar(3) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'INR',
  `status` enum('created','attempted','paid','failed','cancelled','refunded') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'created',
  `method` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `signature_verified` tinyint(1) NOT NULL DEFAULT '0',
  `failure_code` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `failure_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `checkout_snapshot` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`txn_id`),
  UNIQUE KEY `uq_payment_rzp_order` (`razorpay_order_id`),
  UNIQUE KEY `uq_payment_rzp_payment` (`razorpay_payment_id`),
  UNIQUE KEY `uq_payment_order` (`order_id`),
  KEY `idx_payment_user` (`user_uid`),
  KEY `idx_payment_status` (`status`),
  CONSTRAINT `fk_payment_user`
    FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`),
  CONSTRAINT `fk_payment_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Design notes:
-- * razorpay_order_id UNIQUE  -> one ledger row per gateway order.
-- * razorpay_payment_id UNIQUE -> replay/duplicate verification is rejected.
-- * order_id UNIQUE           -> at most one payment per order (NULLs allowed).
-- * checkout_snapshot stores server-side JSON (cart lines, address, amounts)
--   captured at prepare time, so a later cart edit cannot alter the order.
-- * status='paid' and signature_verified=1 are written by the backend only,
--   after HMAC + Razorpay API verification.
-- * No fake/test transaction rows are inserted.

-- Post-migration verification:
-- SHOW CREATE TABLE payment_transactions;
-- SELECT COUNT(*) FROM payment_transactions;
