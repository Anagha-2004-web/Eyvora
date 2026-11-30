-- =====================================================================
-- EYVORA - demo prices and stock (NON-DESTRUCTIVE)
--
-- The imported catalog had price = 0.00 and stock = 0 for every product,
-- which made the storefront look empty and blocked checkout. This script
-- fills in clearly-labelled dummy values so the app can be demonstrated.
--
-- It only touches price/stock, only for products that are still at 0/0,
-- and it never changes names, descriptions, images, categories or keys.
-- Replace these values with real prices from the Admin dashboard when
-- actual commercial data is available.
--
-- Run with:
--   db\run-demo-prices.cmd
-- =====================================================================

UPDATE `products`
SET
  `price` = CASE `category_id`
    WHEN 6 THEN 1299 + (`pid` % 5) * 200   -- Eyeglasses: 1299 .. 2099
    WHEN 7 THEN 1799 + (`pid` % 5) * 250   -- Frames:     1799 .. 2799
    WHEN 8 THEN 1499 + (`pid` % 5) * 300   -- Sunglasses: 1499 .. 2699
    ELSE 1499
  END,
  `stock` = 18 + (`pid` * 7) % 43          -- 18 .. 60 units
WHERE `price` = 0 AND `stock` = 0;

-- Verification:
-- SELECT category_id, COUNT(*) AS products, MIN(price) AS min_price,
--        MAX(price) AS max_price, MIN(stock) AS min_stock, MAX(stock) AS max_stock
-- FROM products GROUP BY category_id;
-- SELECT COUNT(*) AS still_unpriced FROM products WHERE price = 0;
