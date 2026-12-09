-- =====================================================================
-- EYVORA - V13: brand catalogue (ADDITIVE)
-- Brands are platform-wide reference data managed by the super admin.
-- Products reference a brand row so the storefront can filter by brand.
-- Run once, after V12.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `brands` (
  `brand_id`   int NOT NULL AUTO_INCREMENT,
  `name`       varchar(80) NOT NULL,
  `slug`       varchar(90) NOT NULL,
  `logo_url`   varchar(500) DEFAULT NULL,
  `is_active`  tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`brand_id`),
  UNIQUE KEY `uk_brands_name` (`name`),
  UNIQUE KEY `uk_brands_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `brands` (`name`, `slug`) VALUES
  ('Unbranded',     'unbranded'),
  ('Titan',         'titan'),
  ('Ray-Ban',       'ray-ban'),
  ('Oakley',        'oakley'),
  ('Fastrack',      'fastrack'),
  ('Vincent Chase', 'vincent-chase');

-- Post-migration verification:
-- SELECT brand_id, name, slug FROM brands ORDER BY brand_id;
