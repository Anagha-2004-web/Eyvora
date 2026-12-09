-- =====================================================================
-- EYVORA - V12: marketplace roles + dealer profiles (ADDITIVE)
-- Introduces the three marketplace roles and the dealer/vendor profile.
-- Existing rows are translated in place:
--   user  -> customer
--   admin -> super_admin
-- Legacy values stay in the enum so older builds and tokens keep working.
-- Run once, after V11 and a fresh backup.
-- =====================================================================

ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('user','customer','admin','super_admin','seller','dealer')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'customer';

UPDATE `users` SET `role` = 'customer'    WHERE `role` = 'user';
UPDATE `users` SET `role` = 'super_admin' WHERE `role` = 'admin';

CREATE TABLE IF NOT EXISTS `dealers` (
  `dealer_id`        int NOT NULL AUTO_INCREMENT,
  `user_uid`         int NOT NULL,
  `shop_name`        varchar(120) NOT NULL,
  `slug`             varchar(140) NOT NULL,
  `legal_name`       varchar(150) DEFAULT NULL,
  `address_line1`    varchar(150) NOT NULL,
  `address_line2`    varchar(150) DEFAULT NULL,
  `city`             varchar(80)  NOT NULL,
  `state`            varchar(80)  NOT NULL,
  `pincode`          varchar(12)  NOT NULL,
  `gst_number`       varchar(20)  DEFAULT NULL,
  `contact_email`    varchar(120) NOT NULL,
  `phone`            varchar(20)  NOT NULL,
  `approval_status`  varchar(20)  NOT NULL DEFAULT 'pending',
  `rejection_reason` varchar(255) DEFAULT NULL,
  `commission_rate`  decimal(5,2) NOT NULL DEFAULT 12.00,
  `logo_url`         varchar(500) DEFAULT NULL,
  `approved_at`      timestamp NULL DEFAULT NULL,
  `approved_by`      int DEFAULT NULL,
  `created_at`       timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`dealer_id`),
  UNIQUE KEY `uk_dealers_user` (`user_uid`),
  UNIQUE KEY `uk_dealers_slug` (`slug`),
  UNIQUE KEY `uk_dealers_gst` (`gst_number`),
  KEY `idx_dealers_status_city` (`approval_status`, `city`),
  CONSTRAINT `fk_dealers_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`),
  CONSTRAINT `chk_dealers_commission` CHECK (`commission_rate` BETWEEN 0 AND 60)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notes:
-- * approval_status: pending | approved | rejected | suspended
-- * commission_rate is snapshotted onto each sub-order, so later edits only
--   affect new orders.
-- * No dealer is seeded here: DemoMarketplaceBootstrap creates demo shops with
--   BCrypt passwords, and real registrations go through the API.

-- Post-migration verification:
-- SHOW COLUMNS FROM users LIKE 'role';
-- SHOW TABLES LIKE 'dealers';
