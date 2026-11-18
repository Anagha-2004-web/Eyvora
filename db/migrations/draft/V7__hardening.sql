-- =====================================================================
-- EYVORA — V7 (OPTIONAL): hardening
--   1. users.token_version -> immediate JWT revocation on logout/password change
--   2. CHECK constraints  -> last-resort data integrity
--   3. FULLTEXT index     -> optional faster catalogue search
-- Run only if approved. Run preflight checks first.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 7.1 Token revocation without a token table.
-- JWT carries "ver"; the filter compares it with users.token_version.
-- Logout/password change increments the value, invalidating old tokens.
-- ---------------------------------------------------------------------
ALTER TABLE `users`
  ADD COLUMN `token_version` int NOT NULL DEFAULT '0' AFTER `is_active`;

-- ---------------------------------------------------------------------
-- 7.2 CHECK constraints (MySQL 8.0.16+ enforces them).
-- Preflight: all existing rows must satisfy these.
--   SELECT COUNT(*) FROM cart WHERE quantity <= 0;          -- expected 0
--   SELECT COUNT(*) FROM products WHERE price < 0;          -- expected 0
--   SELECT COUNT(*) FROM products WHERE stock < 0;          -- expected 0
--   SELECT COUNT(*) FROM order_items WHERE quantity <= 0;   -- expected 0
-- ---------------------------------------------------------------------
ALTER TABLE `cart`
  ADD CONSTRAINT `chk_cart_quantity` CHECK (`quantity` > 0);

ALTER TABLE `products`
  ADD CONSTRAINT `chk_products_price` CHECK (`price` >= 0),
  ADD CONSTRAINT `chk_products_stock` CHECK (`stock` >= 0);

ALTER TABLE `order_items`
  ADD CONSTRAINT `chk_order_items_quantity` CHECK (`quantity` > 0);

-- ---------------------------------------------------------------------
-- 7.3 Optional FULLTEXT search index.
-- With only 100 products, LIKE '%term%' is sufficient and simpler.
-- Add this only if catalogue search volume justifies it. The search
-- service will use MATCH ... AGAINST for queries of 3+ characters.
-- ---------------------------------------------------------------------
ALTER TABLE `products`
  ADD FULLTEXT KEY `ft_products_search` (`name`, `description`);

-- Post-migration verification:
-- SHOW CREATE TABLE users;
-- SHOW CREATE TABLE cart;
-- SHOW CREATE TABLE products;
-- SHOW CREATE TABLE order_items;
