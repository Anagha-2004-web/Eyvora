-- =====================================================================
-- EYVORA — V2: product merchandising (ADDITIVE)
-- Adds admin-curated featured flag and a genuine compare-at price for
-- offers. No existing value is changed; both columns default to "unset".
-- Run once, after V1 and a fresh backup.
-- =====================================================================

ALTER TABLE `products`
  ADD COLUMN `compare_at_price` decimal(10,2) DEFAULT NULL AFTER `price`,
  ADD COLUMN `is_featured` tinyint(1) NOT NULL DEFAULT '0' AFTER `is_active`,
  ADD KEY `idx_products_active` (`is_active`),
  ADD KEY `idx_products_featured` (`is_featured`);

-- Notes:
-- * compare_at_price NULL  = no offer; storefront shows no strikethrough.
-- * compare_at_price > price = real offer; the API computes the saving.
-- * is_featured = 0 for all 100 existing products (no invented curation).
-- * price and stock are NOT touched.

-- Post-migration verification:
-- SHOW CREATE TABLE products;
-- SELECT COUNT(*) AS products, SUM(is_featured) AS featured, COUNT(compare_at_price) AS offers FROM products;
