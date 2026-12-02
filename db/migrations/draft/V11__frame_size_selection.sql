-- =====================================================================
-- EYVORA — V11: frame size selection (ADDITIVE)
-- Stores the customer-selected frame size with each cart item and each
-- ordered item so the chosen size is preserved through checkout and the
-- order lifecycle.
-- Does NOT modify existing columns, data, products, prices or stock.
-- Run once, after V10 and a fresh backup.
-- =====================================================================

ALTER TABLE `cart`
  ADD COLUMN `selected_size` varchar(20)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `quantity`;

ALTER TABLE `order_items`
  ADD COLUMN `selected_size` varchar(20)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `quantity`;

-- Notes:
-- * Backward compatible: existing cart/order items keep NULL selected_size.
-- * Frontend treats NULL as "no size selected / single size available".
-- * Admin product editor already edits product_specs.frame_size; this column
--   records the shopper's per-item choice, not the product's nominal size.

-- Post-migration verification:
-- SHOW COLUMNS FROM cart LIKE 'selected_size';
-- SHOW COLUMNS FROM order_items LIKE 'selected_size';
