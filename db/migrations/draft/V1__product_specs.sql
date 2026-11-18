-- =====================================================================
-- EYVORA — V1: product_specs (ADDITIVE)
-- 1:1 extension of products for specifications/filters + Virtual Try-On.
-- Does NOT modify products, existing rows, prices, stock, or image URLs.
-- Run once, after 00_preflight_checks.sql and a fresh backup.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `product_specs` (
  `pid` int NOT NULL,
  `frame_shape` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `frame_material` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `frame_color` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lens_type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gender` enum('men','women','unisex','kids') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unisex',
  `frame_size` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `frame_width_mm` int DEFAULT NULL,
  `lens_width_mm` int DEFAULT NULL,
  `bridge_mm` int DEFAULT NULL,
  `temple_mm` int DEFAULT NULL,
  `weight_grams` int DEFAULT NULL,
  `tryon_overlay_url` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tryon_scale` decimal(5,3) NOT NULL DEFAULT '1.000',
  `tryon_offset_y` decimal(5,3) NOT NULL DEFAULT '0.000',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pid`),
  CONSTRAINT `fk_product_specs_product`
    FOREIGN KEY (`pid`) REFERENCES `products` (`pid`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- No rows are inserted. Existing products keep their current data untouched.
-- The Virtual Try-On falls back to products.image_url when tryon_overlay_url is NULL.

-- Post-migration verification:
-- SHOW CREATE TABLE product_specs;
-- SELECT COUNT(*) AS products, (SELECT COUNT(*) FROM product_specs) AS specs FROM products;
