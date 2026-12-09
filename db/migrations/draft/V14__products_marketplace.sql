-- =====================================================================
-- EYVORA - V14: products become marketplace listings (ADDITIVE)
-- Adds the owning dealer, the brand reference and the try-on asset state.
-- The existing `stock` column stays as the stock counter (DTOs may still call
-- it stockQuantity); `row_version` enables optimistic locking on writes.
-- Run once, after V13.
-- =====================================================================

ALTER TABLE `products`
  ADD COLUMN `dealer_id`       int DEFAULT NULL AFTER `category_id`,
  ADD COLUMN `brand_id`        int DEFAULT NULL AFTER `dealer_id`,
  ADD COLUMN `tryon_asset_url` varchar(500) DEFAULT NULL AFTER `image_url`,
  ADD COLUMN `tryon_status`    varchar(20) NOT NULL DEFAULT 'missing' AFTER `tryon_asset_url`,
  ADD COLUMN `row_version`     int NOT NULL DEFAULT 0,
  ADD KEY `idx_products_dealer_active` (`dealer_id`, `is_active`),
  ADD KEY `idx_products_brand` (`brand_id`),
  ADD CONSTRAINT `fk_products_dealer` FOREIGN KEY (`dealer_id`) REFERENCES `dealers` (`dealer_id`),
  ADD CONSTRAINT `fk_products_brand`  FOREIGN KEY (`brand_id`)  REFERENCES `brands` (`brand_id`);

-- tryon_status: missing | pending_review | approved | rejected
-- A product without an owning dealer stays visible (legacy catalogue) until
-- DemoMarketplaceBootstrap or the dealer dashboard assigns it. The storefront
-- query in later phases only hides products whose dealer is not approved.

-- Post-migration verification:
-- SHOW COLUMNS FROM products LIKE 'dealer_id';
-- SHOW COLUMNS FROM products LIKE 'brand_id';
-- SHOW COLUMNS FROM products LIKE 'tryon_status';
