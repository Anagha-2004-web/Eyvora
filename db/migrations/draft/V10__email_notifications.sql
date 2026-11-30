-- =====================================================================
-- EYVORA - V10: transactional email audit + duplicate prevention (ADDITIVE)
--
-- One row per email the application attempts to send. The unique
-- `dedupe_key` enforces "at most one" welcome email per account
-- (`welcome:<uid>`) and one payment receipt per order (`payment:<order_id>`),
-- even if registration, payment verification or order placement is retried.
--
-- No existing table, column, row, key or index is modified or removed.
-- The application runs unchanged if this table is absent only when the
-- schema guard is disabled; otherwise apply this migration first.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `email_notifications` (
  `notification_id` bigint NOT NULL AUTO_INCREMENT,
  `dedupe_key` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `notification_type` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_uid` int DEFAULT NULL,
  `order_id` int DEFAULT NULL,
  `recipient` varchar(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `attempts` int NOT NULL DEFAULT '0',
  `last_error` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`notification_id`),
  UNIQUE KEY `uk_email_notifications_dedupe` (`dedupe_key`),
  KEY `idx_email_notifications_user` (`user_uid`),
  KEY `idx_email_notifications_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notes:
-- * `status` is 'pending' while the SMTP call is in flight, then 'sent' or
--   'failed'. A failed email never changes the order/payment/registration.
-- * `recipient` stores the address actually used, for support/audit.
-- * No email body or credentials are stored here.
--
-- Post-migration verification:
-- SHOW CREATE TABLE email_notifications;
-- SELECT COUNT(*) AS emails FROM email_notifications;  -- 0
