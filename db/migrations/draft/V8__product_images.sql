-- =====================================================================
-- EYVORA — V8 (OPTIONAL / PROPOSED): product image gallery (ADDITIVE)
-- Supports multiple images per product without changing the existing
-- products.image_url column or any existing product row.
--
-- The primary image remains products.image_url (preserved exactly).
-- This table stores ADDITIONAL gallery images only. It is never used to
-- replace the primary image.
--
-- No rows are inserted. The admin adds real image URLs later.
-- Run only if multiple images per product are approved.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `product_images` (
  `image_id` int NOT NULL AUTO_INCREMENT,
  `product_pid` int NOT NULL,
  `image_url` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `alt_text` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`image_id`),
  UNIQUE KEY `uq_product_images_url` (`product_pid`,`image_url`),
  KEY `idx_product_images_product` (`product_pid`,`sort_order`),
  CONSTRAINT `fk_product_images_product`
    FOREIGN KEY (`product_pid`) REFERENCES `products` (`pid`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- API behaviour after this migration:
--   gallery = [products.image_url] + product_images ordered by sort_order
--   The first entry is always the existing primary image.
--
-- Try-On overlays are NOT stored here. They use
-- product_specs.tryon_overlay_url (V1), with automatic cut-out from
-- products.image_url as the fallback.
--
-- Post-migration verification:
-- SHOW CREATE TABLE product_images;
-- SELECT COUNT(*) AS products,
--        (SELECT COUNT(*) FROM product_images) AS extra_images
-- FROM products;
