-- =====================================================================
-- EYVORA - V15: parent orders + per-dealer sub-orders (ADDITIVE)
-- A customer checkout still produces one parent `orders` row that owns the
-- payment. Each dealer in the cart gets a `sub_orders` row with its own
-- status, tracking and commission snapshot.
-- Run once, after V14.
-- =====================================================================

ALTER TABLE `orders`
  ADD COLUMN `subtotal_amount` decimal(10,2) DEFAULT NULL AFTER `total_amount`,
  ADD COLUMN `platform_fee`    decimal(10,2) NOT NULL DEFAULT 0.00 AFTER `subtotal_amount`;

CREATE TABLE IF NOT EXISTS `sub_orders` (
  `sub_order_id`        int NOT NULL AUTO_INCREMENT,
  `order_id`            int NOT NULL,
  `dealer_id`           int NOT NULL,
  `dealer_name`         varchar(120) NOT NULL,
  `status`              varchar(30) NOT NULL DEFAULT 'pending',
  `subtotal`            decimal(10,2) NOT NULL,
  `commission_rate`     decimal(5,2)  NOT NULL,
  `commission_amount`   decimal(10,2) NOT NULL,
  `dealer_earning`      decimal(10,2) NOT NULL,
  `tracking_number`     varchar(80)  DEFAULT NULL,
  `courier_partner`     varchar(60)  DEFAULT NULL,
  `tracking_url`        varchar(500) DEFAULT NULL,
  `estimated_delivery`  date DEFAULT NULL,
  `shipped_at`          timestamp NULL DEFAULT NULL,
  `delivered_at`        timestamp NULL DEFAULT NULL,
  `cancelled_at`        timestamp NULL DEFAULT NULL,
  `cancellation_reason` varchar(255) DEFAULT NULL,
  `created_at`          timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`sub_order_id`),
  UNIQUE KEY `uk_sub_order_dealer` (`order_id`, `dealer_id`),
  KEY `idx_sub_orders_dealer_status` (`dealer_id`, `status`, `created_at`),
  CONSTRAINT `fk_sub_orders_order`  FOREIGN KEY (`order_id`)  REFERENCES `orders` (`order_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sub_orders_dealer` FOREIGN KEY (`dealer_id`) REFERENCES `dealers` (`dealer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- status: pending | confirmed | packed | shipped | out_for_delivery | delivered | cancelled
-- dealer_name and the commission columns are snapshots taken at checkout so
-- later shop renames or commission changes never rewrite history.

-- Post-migration verification:
-- SHOW COLUMNS FROM orders LIKE 'subtotal_amount';
-- SHOW TABLES LIKE 'sub_orders';
