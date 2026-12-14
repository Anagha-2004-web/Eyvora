-- Eyvora - full schema for a fresh managed MySQL (Aiven)
-- Base schema + catalogue from 'eyvora db.sql', followed by additive migrations V1-V20.
-- Safe on an EMPTY database: DROP TABLE / CREATE DATABASE / USE / LOCK TABLES removed;
-- view recreated with SQL SECURITY INVOKER (no DEFINER=root@localhost, which Aiven rejects).
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;

-- MySQL dump 10.13  Distrib 8.4.11, for Win64 (x86_64)
--
-- Host: localhost    Database: eyvora
-- ------------------------------------------------------
-- Server version	8.4.11

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `eyvora`
--



--
-- Table structure for table `cart`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cart` (
  `cart_id` int NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `product_pid` int NOT NULL,
  `quantity` int DEFAULT '1',
  `added_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`cart_id`),
  UNIQUE KEY `user_uid` (`user_uid`,`product_pid`),
  KEY `product_pid` (`product_pid`),
  KEY `idx_cart_user` (`user_uid`),
  CONSTRAINT `cart_ibfk_1` FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`) ON DELETE CASCADE,
  CONSTRAINT `cart_ibfk_2` FOREIGN KEY (`product_pid`) REFERENCES `products` (`pid`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cart`
--

/*!40000 ALTER TABLE `cart` DISABLE KEYS */;
/*!40000 ALTER TABLE `cart` ENABLE KEYS */;

--
-- Table structure for table `categories`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `cat_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`cat_id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'Electronics','Gadgets and devices','2026-09-23 16:31:25'),(2,'Clothing','Apparel and fashion','2026-09-23 16:31:25'),(3,'Home & Garden','Home improvement','2026-09-23 16:31:25'),(4,'Sports','Sports and fitness','2026-09-23 16:31:25'),(5,'Books','Literary works','2026-09-23 16:31:25'),(6,'Eyeglasses','Eyewear products','2026-11-17 09:12:45'),(7,'Frames','Eyewear frames','2026-11-17 09:12:45'),(8,'Sunglasses','Sunglasses','2026-11-17 09:12:45');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;

--
-- Table structure for table `order_items`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `item_id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_pid` int NOT NULL,
  `quantity` int NOT NULL,
  `price_per_unit` decimal(10,2) NOT NULL,
  `total_price` decimal(10,2) NOT NULL,
  PRIMARY KEY (`item_id`),
  KEY `product_pid` (`product_pid`),
  KEY `idx_order_items_order` (`order_id`),
  CONSTRAINT `order_items_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`) ON DELETE CASCADE,
  CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`product_pid`) REFERENCES `products` (`pid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;

--
-- Temporary view structure for view `order_summary`
--

/*!50001 DROP VIEW IF EXISTS `order_summary`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `order_summary` AS SELECT 
 1 AS `order_id`,
 1 AS `customer_name`,
 1 AS `total_amount`,
 1 AS `status`,
 1 AS `order_date`,
 1 AS `items`,
 1 AS `item_count`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `orders`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `order_id` int NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `total_amount` decimal(10,2) NOT NULL,
  `status` enum('pending','processing','shipped','delivered','cancelled') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `shipping_address` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_method` enum('card','cod','wallet','bank_transfer') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `order_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `delivered_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`order_id`),
  KEY `idx_order_user` (`user_uid`),
  CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;

--
-- Table structure for table `products`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `pid` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `category_id` int DEFAULT NULL,
  `price` decimal(10,2) NOT NULL,
  `stock` int DEFAULT '0',
  `image_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `seller_uid` int DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pid`),
  KEY `idx_products_category` (`category_id`),
  KEY `idx_products_seller` (`seller_uid`),
  CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`cat_id`),
  CONSTRAINT `products_ibfk_2` FOREIGN KEY (`seller_uid`) REFERENCES `users` (`uid`)
) ENGINE=InnoDB AUTO_INCREMENT=101 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,'Eyvora Classic Slim Eyeglasses - EV-001',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(36).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(2,'Eyvora Modern Bold Eyeglasses - EV-002',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(37).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(3,'Eyvora Retro Round Eyeglasses - EV-003',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(38).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(4,'Eyvora Executive Square Eyeglasses - EV-004',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(39).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(5,'Eyvora Aviator Luxe Eyeglasses - EV-005',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(40).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(6,'Eyvora Titanium Air Eyeglasses - EV-006',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(41).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(7,'Eyvora Urban Wayfarer Eyeglasses - EV-007',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(42).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(8,'Eyvora Cat-Eye Elegance Eyeglasses - EV-008',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(43).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(9,'Eyvora Geometric Minimal Eyeglasses - EV-009',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(44).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(10,'Eyvora Acetate Matte Eyeglasses - EV-010',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(45).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(11,'Eyvora Browline Vintage Eyeglasses - EV-011',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(46).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(12,'Eyvora Rimless Ultra Eyeglasses - EV-012',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(47).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(13,'Eyvora Sport Polarized Eyeglasses - EV-013',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(48).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(14,'Eyvora Gradient Horizon Eyeglasses - EV-014',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(49).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(15,'Eyvora Crystal Clear Eyeglasses - EV-015',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(50).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(16,'Eyvora Tortoise Heritage Eyeglasses - EV-016',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(51).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(17,'Eyvora Deep Indigo Eyeglasses - EV-017',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(52).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(18,'Eyvora Metallic Sleek Eyeglasses - EV-018',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(53).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(19,'Eyvora Amber Glow Eyeglasses - EV-019',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(54).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(20,'Eyvora Onyx Studio Eyeglasses - EV-020',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(55).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(21,'Eyvora Nordic Pine Eyeglasses - EV-021',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(56).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(22,'Eyvora Rose Gold Chic Eyeglasses - EV-022',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(57).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(23,'Eyvora Matte Carbon Eyeglasses - EV-023',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(58).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(24,'Eyvora Architectural Dual Eyeglasses - EV-024',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(59).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(25,'Eyvora Prism Horizon Eyeglasses - EV-025',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(60).png0',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(26,'Eyvora Nordic Slate Eyeglasses - EV-026',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(61).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(27,'Eyvora Cobalt Stream Eyeglasses - EV-027',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(62).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(28,'Eyvora Sepia Breeze Eyeglasses - EV-028',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(63).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(29,'Eyvora Mirrored Eclipse Eyeglasses - EV-029',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(64).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(30,'Eyvora Steel Line Eyeglasses - EV-030',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(65).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(31,'Eyvora Champagne Lustre Eyeglasses - EV-031',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(66).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(32,'Eyvora Midnight Shadow Eyeglasses - EV-032',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(67).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(33,'Eyvora Graphite Pro Eyeglasses - EV-033',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(68).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(34,'Eyvora Walnut Grain Eyeglasses - EV-034',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(69).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(35,'Eyvora Platinum Edge Eyeglasses - EV-035',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(70).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(36,'Eyvora Obsidian Glaze Eyeglasses - EV-036',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(71).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(37,'Eyvora Frost Titanium Eyeglasses - EV-037',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images.jpg',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(38,'Eyvora Emerald Accent Optical Frame - EV-038',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(10).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(39,'Eyvora Havana Legacy Optical Frame - EV-039',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(11).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(40,'Eyvora Celestial Gold Optical Frame - EV-040',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(12).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(41,'Eyvora Classic Slim Optical Frame - EV-041',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(13).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(42,'Eyvora Modern Bold Optical Frame - EV-042',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(14).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(43,'Eyvora Retro Round Optical Frame - EV-043',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(15).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(44,'Eyvora Executive Square Optical Frame - EV-044',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(16).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(45,'Eyvora Aviator Luxe Optical Frame - EV-045',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(17).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(46,'Eyvora Titanium Air Optical Frame - EV-046',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(18).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(47,'Eyvora Urban Wayfarer Optical Frame - EV-047',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(19).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(48,'Eyvora Cat-Eye Elegance Optical Frame - EV-048',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(2).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(49,'Eyvora Geometric Minimal Optical Frame - EV-049',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(20).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(50,'Eyvora Acetate Matte Optical Frame - EV-050',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(21).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(51,'Eyvora Browline Vintage Optical Frame - EV-051',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(22).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(52,'Eyvora Rimless Ultra Optical Frame - EV-052',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(23).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(53,'Eyvora Sport Polarized Optical Frame - EV-053',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(24).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(54,'Eyvora Gradient Horizon Optical Frame - EV-054',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(25).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(55,'Eyvora Crystal Clear Optical Frame - EV-055',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(26).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(56,'Eyvora Tortoise Heritage Optical Frame - EV-056',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(27).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(57,'Eyvora Deep Indigo Optical Frame - EV-057',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(28).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(58,'Eyvora Metallic Sleek Optical Frame - EV-058',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(29).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(59,'Eyvora Amber Glow Optical Frame - EV-059',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(3).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(60,'Eyvora Onyx Studio Optical Frame - EV-060',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(30).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(61,'Eyvora Nordic Pine Optical Frame - EV-061',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(31).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(62,'Eyvora Rose Gold Chic Optical Frame - EV-062',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(32).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(63,'Eyvora Matte Carbon Optical Frame - EV-063',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(33).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(64,'Eyvora Architectural Dual Optical Frame - EV-064',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(34).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(65,'Eyvora Prism Horizon Optical Frame - EV-065',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(4).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(66,'Eyvora Nordic Slate Optical Frame - EV-066',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(5).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(67,'Eyvora Cobalt Stream Optical Frame - EV-067',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(6).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(68,'Eyvora Sepia Breeze Optical Frame - EV-068',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(33).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(69,'Eyvora Mirrored Eclipse Optical Frame - EV-069',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(8).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(70,'Eyvora Steel Line Optical Frame - EV-070',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(9).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(71,'Eyvora Champagne Lustre Optical Frame - EV-071',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images.png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(72,'Eyvora Midnight Shadow Sunglasses - EV-072',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(100).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(73,'Eyvora Graphite Pro Sunglasses - EV-073',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(72).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(74,'Eyvora Walnut Grain Sunglasses - EV-074',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(73).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(75,'Eyvora Platinum Edge Sunglasses - EV-075',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(74).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(76,'Eyvora Obsidian Glaze Sunglasses - EV-076',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(75).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(77,'Eyvora Frost Titanium Sunglasses - EV-077',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(76).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(78,'Eyvora Emerald Accent Sunglasses - EV-078',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(77).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(79,'Eyvora Havana Legacy Sunglasses - EV-079',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(78).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(80,'Eyvora Celestial Gold Sunglasses - EV-080',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(79).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(81,'Eyvora Classic Slim Sunglasses - EV-081',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(80).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(82,'Eyvora Modern Bold Sunglasses - EV-082',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(100).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(83,'Eyvora Retro Round Sunglasses - EV-083',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(82).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(84,'Eyvora Executive Square Sunglasses - EV-084',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(83).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(85,'Eyvora Aviator Luxe Sunglasses - EV-085',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(84).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(86,'Eyvora Titanium Air Sunglasses - EV-086',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(85).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(87,'Eyvora Urban Wayfarer Sunglasses - EV-087',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(86).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(88,'Eyvora Cat-Eye Elegance Sunglasses - EV-088',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(87).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(89,'Eyvora Geometric Minimal Sunglasses - EV-089',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(88).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(90,'Eyvora Acetate Matte Sunglasses - EV-090',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(89).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(91,'Eyvora Browline Vintage Sunglasses - EV-091',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(90).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(92,'Eyvora Rimless Ultra Sunglasses - EV-092',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(91).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(93,'Eyvora Sport Polarized Sunglasses - EV-093',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(92).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(94,'Eyvora Gradient Horizon Sunglasses - EV-094',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(93).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(95,'Eyvora Crystal Clear Sunglasses - EV-095',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(94).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(96,'Eyvora Tortoise Heritage Sunglasses - EV-096',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(95).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(97,'Eyvora Deep Indigo Sunglasses - EV-097',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(96).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(98,'Eyvora Metallic Sleek Sunglasses - EV-098',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(97).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(99,'Eyvora Amber Glow Sunglasses - EV-099',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(98).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(100,'Eyvora Onyx Studio Sunglasses - EV-100',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(99).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;

--
-- Table structure for table `users`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `uid` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `ph_no` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `pwd` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `cpwd` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('user','admin','seller') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'user',
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`uid`),
  UNIQUE KEY `ph_no` (`ph_no`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_email` (`email`),
  KEY `idx_users_phone` (`ph_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;

--
-- Current Database: `eyvora`
--


--
-- Final view structure for view `order_summary`
--

/*!50001 DROP VIEW IF EXISTS `order_summary`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 SQL SECURITY INVOKER */
/*!50001 VIEW `order_summary` AS select `o`.`order_id` AS `order_id`,`u`.`name` AS `customer_name`,`o`.`total_amount` AS `total_amount`,`o`.`status` AS `status`,`o`.`order_date` AS `order_date`,group_concat(concat(`p`.`name`,' (',`oi`.`quantity`,')') separator ',') AS `items`,count(`oi`.`item_id`) AS `item_count` from (((`orders` `o` join `users` `u` on((`o`.`user_uid` = `u`.`uid`))) join `order_items` `oi` on((`o`.`order_id` = `oi`.`order_id`))) join `products` `p` on((`oi`.`product_pid` = `p`.`pid`))) group by `o`.`order_id` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;


-- =====================================================================
-- Additive migrations V1-V20 (same as db/migrations/draft)
-- =====================================================================

-- ---- V1__product_specs.sql ----
-- =====================================================================
-- EYVORA â€” V1: product_specs (ADDITIVE)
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

-- ---- V2__product_merchandising.sql ----
-- =====================================================================
-- EYVORA â€” V2: product merchandising (ADDITIVE)
-- Adds admin-curated featured flag and a genuine compare-at price for
-- offers. No existing value is changed; both columns default to "unset".
-- Run once, after V1 and a fresh backup.
-- =====================================================================

ALTER TABLE `products`
  ADD COLUMN `compare_at_price` decimal(10,2) DEFAULT NULL AFTER `price`,
  ADD COLUMN `is_featured` tinyint(1) NOT NULL DEFAULT '0' AFTER `is_active`,
  ADD KEY `idx_products_active` (`is_active`),
  ADD KEY `idx_products_featured` (`is_featured`);

-- Notes:
-- * compare_at_price NULL  = no offer; storefront shows no strikethrough.
-- * compare_at_price > price = real offer; the API computes the saving.
-- * is_featured = 0 for all 100 existing products (no invented curation).
-- * price and stock are NOT touched.

-- Post-migration verification:
-- SHOW CREATE TABLE products;
-- SELECT COUNT(*) AS products, SUM(is_featured) AS featured, COUNT(compare_at_price) AS offers FROM products;

-- ---- V3__payment_transactions.sql ----
-- =====================================================================
-- EYVORA â€” V3: payment_transactions (ADDITIVE)
-- Secure Razorpay transaction ledger with idempotency constraints.
-- No existing table is modified.
-- Run once, after V2 and a fresh backup.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `payment_transactions` (
  `txn_id` bigint NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `order_id` int DEFAULT NULL,
  `provider` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'razorpay',
  `razorpay_order_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `razorpay_payment_id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `razorpay_signature` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `amount` decimal(10,2) NOT NULL,
  `currency` varchar(3) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'INR',
  `status` enum('created','attempted','paid','failed','cancelled','refunded') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'created',
  `method` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `signature_verified` tinyint(1) NOT NULL DEFAULT '0',
  `failure_code` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `failure_reason` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `checkout_snapshot` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`txn_id`),
  UNIQUE KEY `uq_payment_rzp_order` (`razorpay_order_id`),
  UNIQUE KEY `uq_payment_rzp_payment` (`razorpay_payment_id`),
  UNIQUE KEY `uq_payment_order` (`order_id`),
  KEY `idx_payment_user` (`user_uid`),
  KEY `idx_payment_status` (`status`),
  CONSTRAINT `fk_payment_user`
    FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`),
  CONSTRAINT `fk_payment_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`order_id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Design notes:
-- * razorpay_order_id UNIQUE  -> one ledger row per gateway order.
-- * razorpay_payment_id UNIQUE -> replay/duplicate verification is rejected.
-- * order_id UNIQUE           -> at most one payment per order (NULLs allowed).
-- * checkout_snapshot stores server-side JSON (cart lines, address, amounts)
--   captured at prepare time, so a later cart edit cannot alter the order.
-- * status='paid' and signature_verified=1 are written by the backend only,
--   after HMAC + Razorpay API verification.
-- * No fake/test transaction rows are inserted.

-- Post-migration verification:
-- SHOW CREATE TABLE payment_transactions;
-- SELECT COUNT(*) FROM payment_transactions;

-- ---- V4__orders_extensions.sql ----
-- =====================================================================
-- EYVORA â€” V4: order payment/tracking extensions (ADDITIVE)
-- Adds payment state, courier tracking and cancellation metadata.
-- Extends the payment_method enum with values (superset; no data loss).
-- Does NOT change order totals, existing statuses, or any order row.
-- Run once, after V3 and a fresh backup.
-- =====================================================================

ALTER TABLE `orders`
  MODIFY COLUMN `payment_method`
    enum('card','cod','wallet','bank_transfer','upi','netbanking','razorpay')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  ADD COLUMN `payment_status` enum('unpaid','paid','failed','refunded')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'unpaid'
    AFTER `payment_method`,
  ADD COLUMN `tracking_number` varchar(80)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `status`,
  ADD COLUMN `carrier` varchar(60)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `tracking_number`,
  ADD COLUMN `cancelled_at` timestamp NULL DEFAULT NULL AFTER `delivered_at`,
  ADD COLUMN `cancellation_reason` varchar(255)
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `cancelled_at`,
  ADD KEY `idx_orders_status_date` (`status`,`order_date`),
  ADD KEY `idx_orders_payment_status` (`payment_status`);

-- Notes:
-- * payment_method keeps all four original values; upi/netbanking/razorpay
--   are appended so the stored value can match Razorpay's actual method.
-- * payment_status is separate from fulfilment status:
--     online  -> 'unpaid' until verified, then 'paid'
--     COD     -> 'unpaid' until collected (admin action)
--     failed  -> 'failed'; successful refund -> 'refunded'
-- * tracking_number/carrier are admin-entered; no fake tracking data.
-- * Existing orders (currently 0) would receive 'unpaid' by default.
-- * Existing status enum is NOT modified; 'cancelled' already exists.

-- Post-migration verification:
-- SHOW CREATE TABLE orders;
-- SELECT COUNT(*) AS orders, SUM(payment_status='paid') AS paid FROM orders;

-- ---- V5__addresses.sql ----
-- =====================================================================
-- EYVORA â€” V5 (OPTIONAL): saved addresses (ADDITIVE)
-- Address book for checkout convenience. orders.shipping_address remains
-- the immutable snapshot for every placed order.
-- Run only if approved.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `addresses` (
  `address_id` int NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `label` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Home',
  `full_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `line1` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `line2` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `state` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `postal_code` varchar(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `country` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'India',
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`address_id`),
  KEY `idx_addresses_user` (`user_uid`),
  CONSTRAINT `fk_addresses_user`
    FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The service layer enforces at most one default address per user.
-- No rows are inserted.

-- Post-migration verification:
-- SHOW CREATE TABLE addresses;

-- ---- V6__categories.sql ----
-- =====================================================================
-- EYVORA â€” V6 (RECOMMENDED): required eyewear categories (ADDITIVE)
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

-- ---- V7__hardening.sql ----
-- =====================================================================
-- EYVORA â€” V7 (OPTIONAL): hardening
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

-- ---- V8__product_images.sql ----
-- =====================================================================
-- EYVORA â€” V8 (OPTIONAL / PROPOSED): product image gallery (ADDITIVE)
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

-- ---- V9__prescriptions.sql ----
-- =====================================================================
-- EYVORA â€” V9: lens prescriptions (ADDITIVE)
--
-- Stores a user's saved optical powers ("my power") so checkout can offer
-- "use saved power" or "enter new power". Each order keeps its own immutable
-- snapshot of the power that was used, so later edits to the saved values
-- never rewrite historical orders.
--
-- No existing table, column, row or key is modified or removed.
-- Run once, after V1-V8 and a fresh backup.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `user_prescriptions` (
  `prescription_id` int NOT NULL AUTO_INCREMENT,
  `user_uid` int NOT NULL,
  `label` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'My prescription',
  `right_sph` decimal(5,2) DEFAULT NULL,
  `right_cyl` decimal(5,2) DEFAULT NULL,
  `right_axis` smallint DEFAULT NULL,
  `right_add` decimal(4,2) DEFAULT NULL,
  `left_sph` decimal(5,2) DEFAULT NULL,
  `left_cyl` decimal(5,2) DEFAULT NULL,
  `left_axis` smallint DEFAULT NULL,
  `left_add` decimal(4,2) DEFAULT NULL,
  `pd` decimal(4,1) DEFAULT NULL,
  `notes` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`prescription_id`),
  KEY `idx_user_prescriptions_user` (`user_uid`),
  CONSTRAINT `fk_user_prescriptions_user`
    FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-order copy of the prescription actually used at checkout.
ALTER TABLE `orders`
  ADD COLUMN `prescription_snapshot` text
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL
    AFTER `shipping_address`;

-- Notes:
-- * sph/cyl are signed decimals (dioptres), axis is 0-180 degrees, add is the
--   near-vision addition, pd is pupillary distance in millimetres.
-- * Only one row per user should have is_default = 1; the service enforces it.
-- * The FK cascades on account deletion, matching the user table's lifecycle.
-- * Existing orders keep prescription_snapshot = NULL (no prescription used).
--
-- Post-migration verification:
-- SHOW CREATE TABLE user_prescriptions;
-- SHOW CREATE TABLE orders;
-- SELECT COUNT(*) AS prescriptions FROM user_prescriptions; -- 0

-- ---- V10__email_notifications.sql ----
-- =====================================================================
-- EYVORA - V10: transactional email audit + duplicate prevention (ADDITIVE)
--
-- One row per email the application attempts to send. The unique
-- `dedupe_key` enforces "at most one" welcome email per account
-- (`welcome:<uid>`) and one payment receipt per order (`payment:<order_id>`),
-- even if registration, payment verification or order placement is retried.
--
-- No existing table, column, row, key or index is modified or removed.
-- The application runs unchanged if this table is absent only when the
-- schema guard is disabled; otherwise apply this migration first.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `email_notifications` (
  `notification_id` bigint NOT NULL AUTO_INCREMENT,
  `dedupe_key` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `notification_type` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_uid` int DEFAULT NULL,
  `order_id` int DEFAULT NULL,
  `recipient` varchar(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `attempts` int NOT NULL DEFAULT '0',
  `last_error` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`notification_id`),
  UNIQUE KEY `uk_email_notifications_dedupe` (`dedupe_key`),
  KEY `idx_email_notifications_user` (`user_uid`),
  KEY `idx_email_notifications_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notes:
-- * `status` is 'pending' while the SMTP call is in flight, then 'sent' or
--   'failed'. A failed email never changes the order/payment/registration.
-- * `recipient` stores the address actually used, for support/audit.
-- * No email body or credentials are stored here.
--
-- Post-migration verification:
-- SHOW CREATE TABLE email_notifications;
-- SELECT COUNT(*) AS emails FROM email_notifications;  -- 0

-- ---- V11__frame_size_selection.sql ----
-- =====================================================================
-- EYVORA â€” V11: frame size selection (ADDITIVE)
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

-- ---- V12__dealers_and_roles.sql ----
-- =====================================================================
-- EYVORA - V12: marketplace roles + dealer profiles (ADDITIVE)
-- Introduces the three marketplace roles and the dealer/vendor profile.
-- Existing rows are translated in place:
--   user  -> customer
--   admin -> super_admin
-- Legacy values stay in the enum so older builds and tokens keep working.
-- Run once, after V11 and a fresh backup.
-- =====================================================================

ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('user','customer','admin','super_admin','seller','dealer')
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'customer';

UPDATE `users` SET `role` = 'customer'    WHERE `role` = 'user';
UPDATE `users` SET `role` = 'super_admin' WHERE `role` = 'admin';

CREATE TABLE IF NOT EXISTS `dealers` (
  `dealer_id`        int NOT NULL AUTO_INCREMENT,
  `user_uid`         int NOT NULL,
  `shop_name`        varchar(120) NOT NULL,
  `slug`             varchar(140) NOT NULL,
  `legal_name`       varchar(150) DEFAULT NULL,
  `address_line1`    varchar(150) NOT NULL,
  `address_line2`    varchar(150) DEFAULT NULL,
  `city`             varchar(80)  NOT NULL,
  `state`            varchar(80)  NOT NULL,
  `pincode`          varchar(12)  NOT NULL,
  `gst_number`       varchar(20)  DEFAULT NULL,
  `contact_email`    varchar(120) NOT NULL,
  `phone`            varchar(20)  NOT NULL,
  `approval_status`  varchar(20)  NOT NULL DEFAULT 'pending',
  `rejection_reason` varchar(255) DEFAULT NULL,
  `commission_rate`  decimal(5,2) NOT NULL DEFAULT 12.00,
  `logo_url`         varchar(500) DEFAULT NULL,
  `approved_at`      timestamp NULL DEFAULT NULL,
  `approved_by`      int DEFAULT NULL,
  `created_at`       timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`dealer_id`),
  UNIQUE KEY `uk_dealers_user` (`user_uid`),
  UNIQUE KEY `uk_dealers_slug` (`slug`),
  UNIQUE KEY `uk_dealers_gst` (`gst_number`),
  KEY `idx_dealers_status_city` (`approval_status`, `city`),
  CONSTRAINT `fk_dealers_user` FOREIGN KEY (`user_uid`) REFERENCES `users` (`uid`),
  CONSTRAINT `chk_dealers_commission` CHECK (`commission_rate` BETWEEN 0 AND 60)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notes:
-- * approval_status: pending | approved | rejected | suspended
-- * commission_rate is snapshotted onto each sub-order, so later edits only
--   affect new orders.
-- * No dealer is seeded here: DemoMarketplaceBootstrap creates demo shops with
--   BCrypt passwords, and real registrations go through the API.

-- Post-migration verification:
-- SHOW COLUMNS FROM users LIKE 'role';
-- SHOW TABLES LIKE 'dealers';

-- ---- V13__brands.sql ----
-- =====================================================================
-- EYVORA - V13: brand catalogue (ADDITIVE)
-- Brands are platform-wide reference data managed by the super admin.
-- Products reference a brand row so the storefront can filter by brand.
-- Run once, after V12.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `brands` (
  `brand_id`   int NOT NULL AUTO_INCREMENT,
  `name`       varchar(80) NOT NULL,
  `slug`       varchar(90) NOT NULL,
  `logo_url`   varchar(500) DEFAULT NULL,
  `is_active`  tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`brand_id`),
  UNIQUE KEY `uk_brands_name` (`name`),
  UNIQUE KEY `uk_brands_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `brands` (`name`, `slug`) VALUES
  ('Unbranded',     'unbranded'),
  ('Titan',         'titan'),
  ('Ray-Ban',       'ray-ban'),
  ('Oakley',        'oakley'),
  ('Fastrack',      'fastrack'),
  ('Vincent Chase', 'vincent-chase');

-- Post-migration verification:
-- SELECT brand_id, name, slug FROM brands ORDER BY brand_id;

-- ---- V14__products_marketplace.sql ----
-- =====================================================================
-- EYVORA - V14: products become marketplace listings (ADDITIVE)
-- Adds the owning dealer, the brand reference and the try-on asset state.
-- The existing `stock` column stays as the stock counter (DTOs may still call
-- it stockQuantity); `row_version` enables optimistic locking on writes.
-- Run once, after V13.
-- =====================================================================

ALTER TABLE `products`
  ADD COLUMN `dealer_id`       int DEFAULT NULL AFTER `category_id`,
  ADD COLUMN `brand_id`        int DEFAULT NULL AFTER `dealer_id`,
  ADD COLUMN `tryon_asset_url` varchar(500) DEFAULT NULL AFTER `image_url`,
  ADD COLUMN `tryon_status`    varchar(20) NOT NULL DEFAULT 'missing' AFTER `tryon_asset_url`,
  ADD COLUMN `row_version`     int NOT NULL DEFAULT 0,
  ADD KEY `idx_products_dealer_active` (`dealer_id`, `is_active`),
  ADD KEY `idx_products_brand` (`brand_id`),
  ADD CONSTRAINT `fk_products_dealer` FOREIGN KEY (`dealer_id`) REFERENCES `dealers` (`dealer_id`),
  ADD CONSTRAINT `fk_products_brand`  FOREIGN KEY (`brand_id`)  REFERENCES `brands` (`brand_id`);

-- tryon_status: missing | pending_review | approved | rejected
-- A product without an owning dealer stays visible (legacy catalogue) until
-- DemoMarketplaceBootstrap or the dealer dashboard assigns it. The storefront
-- query in later phases only hides products whose dealer is not approved.

-- Post-migration verification:
-- SHOW COLUMNS FROM products LIKE 'dealer_id';
-- SHOW COLUMNS FROM products LIKE 'brand_id';
-- SHOW COLUMNS FROM products LIKE 'tryon_status';

-- ---- V15__sub_orders.sql ----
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

-- ---- V16__order_items_sub_order.sql ----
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

-- ---- V17__shipment_events.sql ----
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

-- ---- V18__email_outbox.sql ----
-- =====================================================================
-- EYVORA - V18: store rendered email bodies for the demo outbox
--
-- Adds the subject and HTML body so a super admin can preview every
-- transactional email even when SMTP is disabled or unreachable.
-- Run once, after V17.
-- =====================================================================

ALTER TABLE `email_notifications`
  ADD COLUMN `subject`   varchar(200) DEFAULT NULL AFTER `recipient`,
  ADD COLUMN `body_html` mediumtext   DEFAULT NULL AFTER `subject`;

-- A few preview rows so the demo outbox is never empty on a fresh install.
-- They use dedupe keys prefixed with 'sample:' and are safe to re-run.
INSERT IGNORE INTO `email_notifications`
  (`dedupe_key`, `notification_type`, `user_uid`, `order_id`, `recipient`,
   `subject`, `body_html`, `status`, `attempts`, `last_error`, `sent_at`)
VALUES
  ('sample:welcome:demo', 'welcome', NULL, NULL, 'demo@eyvora.local',
   'Welcome to Eyvora!',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p><strong>Welcome to Eyvora!</strong> Explore frames from local optical shops and try them on before you buy.</p><p style="color:#6b7280;font-size:13px">This is a sample preview stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:order:3', 'order', NULL, 3, 'demo@eyvora.local',
   'Order #3 confirmed - Eyvora',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p>Thank you for order <strong>#3</strong>. It was split between <strong>Sharma Opticals</strong> and <strong>Vision Point</strong>, so each shop can ship its own parcel.</p><p style="color:#6b7280;font-size:13px">Sample email shown in the super-admin outbox.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:dealer-order:1', 'dealer_order', NULL, 1, 'dealer1@eyvora.local',
   'New order #1 for Sharma Opticals',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hello Sharma Opticals,</p><p>A customer just placed an order that includes frames from your shop. Open your dealer dashboard to confirm and pack it.</p><p style="color:#6b7280;font-size:13px">Sample dealer alert stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL),
  ('sample:shipment:1', 'shipment', NULL, 1, 'demo@eyvora.local',
   'Your Eyvora order #1 has shipped',
   '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937"><h2 style="color:#0f766e;letter-spacing:.12em">EYVORA</h2><p>Hi Demo Shopper,</p><p>Good news - the frames from <strong>Sharma Opticals</strong> are on their way.</p><p>Courier: <strong>Delhivery</strong><br>AWB: <strong>DLV-7788123456</strong><br>Estimated delivery: <strong>14 Dec 2026</strong></p><p style="color:#6b7280;font-size:13px">Sample shipment email stored by the demo marketplace.</p></div>',
   'preview', 1, 'Mail is disabled; stored for admin preview.', NULL);

-- ---- V19__support_contacts.sql ----
-- =====================================================================
-- EYVORA - V19: Contact Us submissions (ADDITIVE)
--
-- Every message sent from the About / Contact Us page is stored here so a
-- super admin can review and triage it. Nothing existing is touched.
-- Run once, after V18.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `support_contacts` (
  `contact_id`   bigint NOT NULL AUTO_INCREMENT,
  `reference`    varchar(24) NOT NULL,
  `user_uid`     int DEFAULT NULL,
  `full_name`    varchar(120) NOT NULL,
  `email`        varchar(254) NOT NULL,
  `phone`        varchar(24) DEFAULT NULL,
  `category`     varchar(40) NOT NULL,
  `message`      varchar(2000) NOT NULL,
  `status`       varchar(20) NOT NULL DEFAULT 'open',
  `admin_note`   varchar(500) DEFAULT NULL,
  `dedupe_key`   char(64) NOT NULL,
  `created_at`   timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`contact_id`),
  UNIQUE KEY `uk_support_contacts_reference` (`reference`),
  UNIQUE KEY `uk_support_contacts_dedupe` (`dedupe_key`),
  KEY `idx_support_contacts_status` (`status`, `created_at`),
  KEY `idx_support_contacts_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- user_uid is intentionally not a foreign key: a contact message must survive
-- an account deletion, and guests can submit without an account.

-- Post-migration verification:
-- SHOW TABLES LIKE 'support_contacts';

-- ---- V20__leads.sql ----
-- =====================================================================
-- EYVORA - V20: Lead capture (ADDITIVE)
--
-- Stores the multi-step lead form answers (product interest, purpose and
-- WhatsApp number) so the team can follow up. Nothing existing is touched.
-- Run once, after V19.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `leads` (
  `lead_id`         bigint NOT NULL AUTO_INCREMENT,
  `reference`       varchar(24) NOT NULL,
  `user_uid`        int DEFAULT NULL,
  `interest`        varchar(30) NOT NULL,
  `purpose`         varchar(30) NOT NULL,
  `country_code`    varchar(8) NOT NULL,
  `whatsapp_number` varchar(20) NOT NULL,
  `status`          varchar(20) NOT NULL DEFAULT 'new',
  `dedupe_key`      char(64) NOT NULL,
  `created_at`      timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`lead_id`),
  UNIQUE KEY `uk_leads_reference` (`reference`),
  UNIQUE KEY `uk_leads_dedupe` (`dedupe_key`),
  KEY `idx_leads_status` (`status`, `created_at`),
  KEY `idx_leads_whatsapp` (`country_code`, `whatsapp_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Post-migration verification:
-- SHOW TABLES LIKE 'leads';

SET FOREIGN_KEY_CHECKS=1;