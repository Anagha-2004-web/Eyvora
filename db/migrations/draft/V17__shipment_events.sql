-- =====================================================================
-- EYVORA - V17: shipment event timeline (ADDITIVE)
-- One row per status transition on a sub-order. Drives the tracking timeline
-- shown to the customer and the dealer's fulfilment history.
-- Run once, after V16.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `shipment_events` (
  `event_id`     bigint NOT NULL AUTO_INCREMENT,
  `sub_order_id` int NOT NULL,
  `status`       varchar(30) NOT NULL,
  `note`         varchar(255) DEFAULT NULL,
  `actor_uid`    int DEFAULT NULL,
  `created_at`   timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`event_id`),
  KEY `idx_shipment_events_sub` (`sub_order_id`, `created_at`),
  CONSTRAINT `fk_shipment_events_sub` FOREIGN KEY (`sub_order_id`)
    REFERENCES `sub_orders` (`sub_order_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- actor_uid is intentionally not a foreign key: demo audit rows should survive
-- an account deletion.

-- Post-migration verification:
-- SHOW TABLES LIKE 'shipment_events';
