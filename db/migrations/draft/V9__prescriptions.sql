-- =====================================================================
-- EYVORA — V9: lens prescriptions (ADDITIVE)
--
-- Stores a user's saved optical powers ("my power") so checkout can offer
-- "use saved power" or "enter new power". Each order keeps its own immutable
-- snapshot of the power that was used, so later edits to the saved values
-- never rewrite historical orders.
--
-- No existing table, column, row or key is modified or removed.
-- Run once, after V1-V8 and a fresh backup.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `user_prescriptions` (
  `prescription_id` int NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `label` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'My prescription',
  `right_sph` decimal(5,2) DEFAULT NULL,
  `right_cyl` decimal(5,2) DEFAULT NULL,
  `right_axis` smallint DEFAULT NULL,
  `right_add` decimal(4,2) DEFAULT NULL,
  `left_sph` decimal(5,2) DEFAULT NULL,
  `left_cyl` decimal(5,2) DEFAULT NULL,
  `left_axis` smallint DEFAULT NULL,
  `left_add` decimal(4,2) DEFAULT NULL,
  `pd` decimal(4,1) DEFAULT NULL,
  `notes` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`prescription_id`),
  KEY `idx_user_prescriptions_user` (`user_uid`),
  CONSTRAINT `fk_user_prescriptions_user`
    FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-order copy of the prescription actually used at checkout.
ALTER TABLE `orders`
  ADD COLUMN `prescription_snapshot` text
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `shipping_address`;

-- Notes:
-- * sph/cyl are signed decimals (dioptres), axis is 0-180 degrees, add is the
--   near-vision addition, pd is pupillary distance in millimetres.
-- * Only one row per user should have is_default = 1; the service enforces it.
-- * The FK cascades on account deletion, matching the user table's lifecycle.
-- * Existing orders keep prescription_snapshot = NULL (no prescription used).
--
-- Post-migration verification:
-- SHOW CREATE TABLE user_prescriptions;
-- SHOW CREATE TABLE orders;
-- SELECT COUNT(*) AS prescriptions FROM user_prescriptions; -- 0
