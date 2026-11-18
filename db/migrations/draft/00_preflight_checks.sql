-- =====================================================================
-- EYVORA — PRE-FLIGHT CHECKS (READ-ONLY)
-- Run before any migration. Makes no changes.
-- Database: eyvora (MySQL 8.4)
-- =====================================================================

-- 1. Confirm the database and version
SELECT DATABASE() AS current_db, VERSION() AS mysql_version;

-- 2. Confirm the existing objects
SELECT TABLE_NAME, TABLE_TYPE
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'eyvora'
ORDER BY TABLE_TYPE, TABLE_NAME;

-- 3. Exact row counts (expected baseline)
SELECT 'users' AS table_name, COUNT(*) AS row_count FROM users
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'cart', COUNT(*) FROM cart
UNION ALL SELECT 'orders', COUNT(*) FROM orders
UNION ALL SELECT 'order_items', COUNT(*) FROM order_items;

-- 4. Product data quality / baseline facts
SELECT
  COUNT(*) AS total_products,
  SUM(description IS NULL OR description = '') AS missing_description,
  SUM(price = 0) AS zero_price,
  SUM(stock = 0) AS zero_stock,
  SUM(image_url IS NULL OR image_url = '') AS missing_image,
  SUM(category_id IS NULL) AS missing_category
FROM products;

-- 5. Category distribution (expected 37 / 34 / 29 + 5 empty legacy)
SELECT c.cat_id, c.name, COUNT(p.pid) AS product_count
FROM categories c
LEFT JOIN products p ON p.category_id = c.cat_id AND p.is_active = 1
GROUP BY c.cat_id, c.name
ORDER BY c.cat_id;

-- 6. Confirm no duplicate product names and no NULL image URLs among existing rows
SELECT name, COUNT(*) AS duplicates
FROM products
GROUP BY name
HAVING COUNT(*) > 1;

SELECT COUNT(*) AS null_or_empty_image_urls
FROM products
WHERE image_url IS NULL OR image_url = '';

-- 7. Confirm the existing view definition
SHOW CREATE VIEW order_summary;

-- 8. Confirm migrations have not already been applied.
--    Each should return 0 before its migration is run.
SELECT COUNT(*) AS product_specs_exists
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'eyvora' AND TABLE_NAME = 'product_specs';

SELECT COUNT(*) AS payment_transactions_exists
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'eyvora' AND TABLE_NAME = 'payment_transactions';

SELECT COUNT(*) AS addresses_exists
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'eyvora' AND TABLE_NAME = 'addresses';

SELECT COUNT(*) AS is_featured_column_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'eyvora' AND TABLE_NAME = 'products' AND COLUMN_NAME = 'is_featured';

SELECT COUNT(*) AS payment_status_column_exists
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'eyvora' AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'payment_status';

-- 9. Verify constraints that the application depends on
SELECT CONSTRAINT_NAME, CONSTRAINT_TYPE, TABLE_NAME
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = 'eyvora'
ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;

SELECT TABLE_NAME, INDEX_NAME, COLUMN_NAME, NON_UNIQUE, SEQ_IN_INDEX
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'eyvora'
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

-- 10. Confirm there are no users yet (admin bootstrap is required)
SELECT COUNT(*) AS total_users,
       SUM(role = 'admin') AS admin_users
FROM users;
