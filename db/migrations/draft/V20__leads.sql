-- =====================================================================
-- EYVORA - V20: Lead capture (ADDITIVE)
--
-- Stores the multi-step lead form answers (product interest, purpose and
-- WhatsApp number) so the team can follow up. Nothing existing is touched.
-- Run once, after V19.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `leads` (
  `lead_id`         bigint NOT NULL AUTO_INCREMENT,
  `reference`       varchar(24) NOT NULL,
  `user_uid`        int DEFAULT NULL,
  `interest`        varchar(30) NOT NULL,
  `purpose`         varchar(30) NOT NULL,
  `country_code`    varchar(8) NOT NULL,
  `whatsapp_number` varchar(20) NOT NULL,
  `status`          varchar(20) NOT NULL DEFAULT 'new',
  `dedupe_key`      char(64) NOT NULL,
  `created_at`      timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`lead_id`),
  UNIQUE KEY `uk_leads_reference` (`reference`),
  UNIQUE KEY `uk_leads_dedupe` (`dedupe_key`),
  KEY `idx_leads_status` (`status`, `created_at`),
  KEY `idx_leads_whatsapp` (`country_code`, `whatsapp_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Post-migration verification:
-- SHOW TABLES LIKE 'leads';
