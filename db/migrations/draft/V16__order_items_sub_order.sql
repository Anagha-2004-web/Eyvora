-- =====================================================================
-- EYVORA - V16: order items join their dealer sub-order (ADDITIVE)
-- Adds the seller snapshot used by the dealer dashboard and the customer's
-- split-shipment view. Existing rows stay NULL until the split engine runs.
-- Run once, after V15.
-- =====================================================================

ALTER TABLE `order_items`
  ADD COLUMN `sub_order_id`          int DEFAULT NULL AFTER `order_id`,
  ADD COLUMN `dealer_id`             int DEFAULT NULL AFTER `sub_order_id`,
  ADD COLUMN `brand_name`            varchar(80) DEFAULT NULL AFTER `product_pid`,
  ADD COLUMN `product_name_snapshot` varchar(150) DEFAULT NULL AFTER `brand_name`,
  ADD COLUMN `image_url_snapshot`    varchar(500) DEFAULT NULL AFTER `product_name_snapshot`,
  ADD KEY `idx_order_items_sub_order` (`sub_order_id`),
  ADD KEY `idx_order_items_dealer` (`dealer_id`),
  ADD CONSTRAINT `fk_order_items_sub_order` FOREIGN KEY (`sub_order_id`)
    REFERENCES `sub_orders` (`sub_order_id`) ON DELETE CASCADE;

-- Name/brand/image snapshots keep historical orders readable even if the
-- catalogue row is renamed, re-imaged or deleted later.

-- Post-migration verification:
-- SHOW COLUMNS FROM order_items LIKE 'sub_order_id';
-- SHOW COLUMNS FROM order_items LIKE 'product_name_snapshot';
