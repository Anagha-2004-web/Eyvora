-- =====================================================================
-- EYVORA - V19: Contact Us submissions (ADDITIVE)
--
-- Every message sent from the About / Contact Us page is stored here so a
-- super admin can review and triage it. Nothing existing is touched.
-- Run once, after V18.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `support_contacts` (
  `contact_id`   bigint NOT NULL AUTO_INCREMENT,
  `reference`    varchar(24) NOT NULL,
  `user_uid`     int DEFAULT NULL,
  `full_name`    varchar(120) NOT NULL,
  `email`        varchar(254) NOT NULL,
  `phone`        varchar(24) DEFAULT NULL,
  `category`     varchar(40) NOT NULL,
  `message`      varchar(2000) NOT NULL,
  `status`       varchar(20) NOT NULL DEFAULT 'open',
  `admin_note`   varchar(500) DEFAULT NULL,
  `dedupe_key`   char(64) NOT NULL,
  `created_at`   timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`contact_id`),
  UNIQUE KEY `uk_support_contacts_reference` (`reference`),
  UNIQUE KEY `uk_support_contacts_dedupe` (`dedupe_key`),
  KEY `idx_support_contacts_status` (`status`, `created_at`),
  KEY `idx_support_contacts_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- user_uid is intentionally not a foreign key: a contact message must survive
-- an account deletion, and guests can submit without an account.

-- Post-migration verification:
-- SHOW TABLES LIKE 'support_contacts';
