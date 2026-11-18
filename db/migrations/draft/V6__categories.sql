-- =====================================================================
-- EYVORA — V6 (RECOMMENDED): required eyewear categories (ADDITIVE)
-- The brief requires Contact Lenses, Computer Glasses and Other Eyewear.
-- They do not exist yet. This adds the categories only.
-- No products are inserted; the admin creates real products later.
-- Existing categories and products are untouched. INSERT IGNORE relies on
-- the existing UNIQUE(name) constraint, so re-running is safe.
-- =====================================================================

INSERT IGNORE INTO `categories` (`name`, `description`) VALUES
  ('Contact Lenses', 'Contact lenses and lens care products'),
  ('Computer Glasses', 'Blue-light filtering computer glasses'),
  ('Other Eyewear', 'Accessories and other eyewear products');

-- The five legacy categories (Electronics, Clothing, Home & Garden, Sports,
-- Books) are preserved. The storefront hides categories with zero active
-- products, so they will not appear in navigation.

-- Post-migration verification:
-- SELECT cat_id, name, description FROM categories ORDER BY cat_id;
-- SELECT c.name, COUNT(p.pid) FROM categories c
--   LEFT JOIN products p ON p.category_id = c.cat_id
--   GROUP BY c.cat_id, c.name ORDER BY c.cat_id;
