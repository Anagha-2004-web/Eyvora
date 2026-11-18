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

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `eyvora` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `eyvora`;

--
-- Table structure for table `cart`
--

DROP TABLE IF EXISTS `cart`;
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

LOCK TABLES `cart` WRITE;
/*!40000 ALTER TABLE `cart` DISABLE KEYS */;
/*!40000 ALTER TABLE `cart` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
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

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'Electronics','Gadgets and devices','2026-09-23 16:31:25'),(2,'Clothing','Apparel and fashion','2026-09-23 16:31:25'),(3,'Home & Garden','Home improvement','2026-09-23 16:31:25'),(4,'Sports','Sports and fitness','2026-09-23 16:31:25'),(5,'Books','Literary works','2026-09-23 16:31:25'),(6,'Eyeglasses','Eyewear products','2026-11-17 09:12:45'),(7,'Frames','Eyewear frames','2026-11-17 09:12:45'),(8,'Sunglasses','Sunglasses','2026-11-17 09:12:45');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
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

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `order_summary`
--

DROP TABLE IF EXISTS `order_summary`;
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

DROP TABLE IF EXISTS `orders`;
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

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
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

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,'Eyvora Classic Slim Eyeglasses - EV-001',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(36).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(2,'Eyvora Modern Bold Eyeglasses - EV-002',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(37).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(3,'Eyvora Retro Round Eyeglasses - EV-003',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(38).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(4,'Eyvora Executive Square Eyeglasses - EV-004',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(39).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(5,'Eyvora Aviator Luxe Eyeglasses - EV-005',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(40).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(6,'Eyvora Titanium Air Eyeglasses - EV-006',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(41).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(7,'Eyvora Urban Wayfarer Eyeglasses - EV-007',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(42).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(8,'Eyvora Cat-Eye Elegance Eyeglasses - EV-008',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(43).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(9,'Eyvora Geometric Minimal Eyeglasses - EV-009',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(44).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(10,'Eyvora Acetate Matte Eyeglasses - EV-010',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(45).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(11,'Eyvora Browline Vintage Eyeglasses - EV-011',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(46).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(12,'Eyvora Rimless Ultra Eyeglasses - EV-012',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(47).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(13,'Eyvora Sport Polarized Eyeglasses - EV-013',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(48).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(14,'Eyvora Gradient Horizon Eyeglasses - EV-014',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(49).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(15,'Eyvora Crystal Clear Eyeglasses - EV-015',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(50).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(16,'Eyvora Tortoise Heritage Eyeglasses - EV-016',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(51).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(17,'Eyvora Deep Indigo Eyeglasses - EV-017',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(52).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(18,'Eyvora Metallic Sleek Eyeglasses - EV-018',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(53).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(19,'Eyvora Amber Glow Eyeglasses - EV-019',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(54).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(20,'Eyvora Onyx Studio Eyeglasses - EV-020',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(55).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(21,'Eyvora Nordic Pine Eyeglasses - EV-021',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(56).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(22,'Eyvora Rose Gold Chic Eyeglasses - EV-022',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(57).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(23,'Eyvora Matte Carbon Eyeglasses - EV-023',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(58).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(24,'Eyvora Architectural Dual Eyeglasses - EV-024',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(59).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(25,'Eyvora Prism Horizon Eyeglasses - EV-025',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(60).png0',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(26,'Eyvora Nordic Slate Eyeglasses - EV-026',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(61).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(27,'Eyvora Cobalt Stream Eyeglasses - EV-027',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(62).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(28,'Eyvora Sepia Breeze Eyeglasses - EV-028',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(63).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(29,'Eyvora Mirrored Eclipse Eyeglasses - EV-029',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(64).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(30,'Eyvora Steel Line Eyeglasses - EV-030',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(65).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(31,'Eyvora Champagne Lustre Eyeglasses - EV-031',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(66).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(32,'Eyvora Midnight Shadow Eyeglasses - EV-032',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(67).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(33,'Eyvora Graphite Pro Eyeglasses - EV-033',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(68).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(34,'Eyvora Walnut Grain Eyeglasses - EV-034',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(69).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(35,'Eyvora Platinum Edge Eyeglasses - EV-035',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(70).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(36,'Eyvora Obsidian Glaze Eyeglasses - EV-036',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images%20(71).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(37,'Eyvora Frost Titanium Eyeglasses - EV-037',NULL,6,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/eyeglasses/images.jpg',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(38,'Eyvora Emerald Accent Optical Frame - EV-038',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(10).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(39,'Eyvora Havana Legacy Optical Frame - EV-039',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(11).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(40,'Eyvora Celestial Gold Optical Frame - EV-040',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(12).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(41,'Eyvora Classic Slim Optical Frame - EV-041',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(13).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(42,'Eyvora Modern Bold Optical Frame - EV-042',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(14).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(43,'Eyvora Retro Round Optical Frame - EV-043',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(15).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(44,'Eyvora Executive Square Optical Frame - EV-044',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(16).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(45,'Eyvora Aviator Luxe Optical Frame - EV-045',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(17).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(46,'Eyvora Titanium Air Optical Frame - EV-046',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(18).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(47,'Eyvora Urban Wayfarer Optical Frame - EV-047',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(19).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(48,'Eyvora Cat-Eye Elegance Optical Frame - EV-048',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(2).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(49,'Eyvora Geometric Minimal Optical Frame - EV-049',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(20).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(50,'Eyvora Acetate Matte Optical Frame - EV-050',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(21).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(51,'Eyvora Browline Vintage Optical Frame - EV-051',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(22).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(52,'Eyvora Rimless Ultra Optical Frame - EV-052',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(23).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(53,'Eyvora Sport Polarized Optical Frame - EV-053',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(24).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(54,'Eyvora Gradient Horizon Optical Frame - EV-054',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(25).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(55,'Eyvora Crystal Clear Optical Frame - EV-055',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(26).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(56,'Eyvora Tortoise Heritage Optical Frame - EV-056',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(27).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(57,'Eyvora Deep Indigo Optical Frame - EV-057',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(28).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(58,'Eyvora Metallic Sleek Optical Frame - EV-058',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(29).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(59,'Eyvora Amber Glow Optical Frame - EV-059',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(3).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(60,'Eyvora Onyx Studio Optical Frame - EV-060',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(30).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(61,'Eyvora Nordic Pine Optical Frame - EV-061',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(31).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(62,'Eyvora Rose Gold Chic Optical Frame - EV-062',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(32).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(63,'Eyvora Matte Carbon Optical Frame - EV-063',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(33).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(64,'Eyvora Architectural Dual Optical Frame - EV-064',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(34).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(65,'Eyvora Prism Horizon Optical Frame - EV-065',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(4).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(66,'Eyvora Nordic Slate Optical Frame - EV-066',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(5).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(67,'Eyvora Cobalt Stream Optical Frame - EV-067',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(6).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(68,'Eyvora Sepia Breeze Optical Frame - EV-068',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(33).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(69,'Eyvora Mirrored Eclipse Optical Frame - EV-069',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(8).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(70,'Eyvora Steel Line Optical Frame - EV-070',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images%20(9).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(71,'Eyvora Champagne Lustre Optical Frame - EV-071',NULL,7,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/frames/images.png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(72,'Eyvora Midnight Shadow Sunglasses - EV-072',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(100).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(73,'Eyvora Graphite Pro Sunglasses - EV-073',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(72).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(74,'Eyvora Walnut Grain Sunglasses - EV-074',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(73).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(75,'Eyvora Platinum Edge Sunglasses - EV-075',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(74).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(76,'Eyvora Obsidian Glaze Sunglasses - EV-076',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(75).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(77,'Eyvora Frost Titanium Sunglasses - EV-077',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(76).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(78,'Eyvora Emerald Accent Sunglasses - EV-078',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(77).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(79,'Eyvora Havana Legacy Sunglasses - EV-079',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(78).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(80,'Eyvora Celestial Gold Sunglasses - EV-080',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(79).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(81,'Eyvora Classic Slim Sunglasses - EV-081',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(80).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(82,'Eyvora Modern Bold Sunglasses - EV-082',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(100).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(83,'Eyvora Retro Round Sunglasses - EV-083',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(82).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(84,'Eyvora Executive Square Sunglasses - EV-084',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(83).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(85,'Eyvora Aviator Luxe Sunglasses - EV-085',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(84).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(86,'Eyvora Titanium Air Sunglasses - EV-086',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(85).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(87,'Eyvora Urban Wayfarer Sunglasses - EV-087',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(86).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(88,'Eyvora Cat-Eye Elegance Sunglasses - EV-088',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(87).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(89,'Eyvora Geometric Minimal Sunglasses - EV-089',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(88).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(90,'Eyvora Acetate Matte Sunglasses - EV-090',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(89).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(91,'Eyvora Browline Vintage Sunglasses - EV-091',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(90).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(92,'Eyvora Rimless Ultra Sunglasses - EV-092',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(91).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(93,'Eyvora Sport Polarized Sunglasses - EV-093',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(92).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(94,'Eyvora Gradient Horizon Sunglasses - EV-094',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(93).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(95,'Eyvora Crystal Clear Sunglasses - EV-095',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(94).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(96,'Eyvora Tortoise Heritage Sunglasses - EV-096',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(95).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(97,'Eyvora Deep Indigo Sunglasses - EV-097',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(96).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(98,'Eyvora Metallic Sleek Sunglasses - EV-098',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(97).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(99,'Eyvora Amber Glow Sunglasses - EV-099',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(98).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45'),(100,'Eyvora Onyx Studio Sunglasses - EV-100',NULL,8,0.00,0,'https://ik.imagekit.io/ml4gfkffl/Eyvora/sunglasses/images%20(99).png',NULL,1,'2026-11-17 09:12:45','2026-11-17 09:12:45');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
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

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Current Database: `eyvora`
--

USE `eyvora`;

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
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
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

-- Dump completed on 2026-11-17 14:52:27
