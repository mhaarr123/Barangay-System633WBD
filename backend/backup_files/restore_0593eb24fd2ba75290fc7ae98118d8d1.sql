-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: 127.0.0.1    Database: barangay_db
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `barangay_db`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `barangay_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci */;

USE `barangay_db`;

--
-- Table structure for table `admins`
--

DROP TABLE IF EXISTS `admins`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `admins` (
  `admin_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `position` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`admin_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `admins_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admins`
--

LOCK TABLES `admins` WRITE;
/*!40000 ALTER TABLE `admins` DISABLE KEYS */;
/*!40000 ALTER TABLE `admins` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `announcements`
--

DROP TABLE IF EXISTS `announcements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `announcements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `admin_id` int(11) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `content` text NOT NULL,
  `date_posted` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_announcement_admin` (`admin_id`),
  CONSTRAINT `fk_announcement_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`admin_id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `announcements`
--

LOCK TABLES `announcements` WRITE;
/*!40000 ALTER TABLE `announcements` DISABLE KEYS */;
/*!40000 ALTER TABLE `announcements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chatbot_entries`
--

DROP TABLE IF EXISTS `chatbot_entries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `chatbot_entries` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `category` varchar(100) NOT NULL,
  `title` varchar(255) NOT NULL,
  `head` varchar(255) DEFAULT NULL,
  `designation` varchar(255) DEFAULT NULL,
  `contact` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chatbot_entries`
--

LOCK TABLES `chatbot_entries` WRITE;
/*!40000 ALTER TABLE `chatbot_entries` DISABLE KEYS */;
INSERT INTO `chatbot_entries` VALUES (16,'Department','Office of the City Administrator','Atty. Eduardo Quintos XIV','City Administrator','(+63) 2 8521 7505 / (+63) 2 8527 0984 / (+63) 2 8527 5004 / (+63) 2 8567 1837','2026-02-23 05:49:11'),(17,'Department','Manila Barangay Bureau','Mr. Joel M. Par','Officer-In-Charge','(+63) 2 5302 6878','2026-02-23 05:49:11'),(18,'Department','Department of Tourism Culture & Arts of Manila','Ms. Cristal Bagatsing','Officer-In-Charge','(+63) 2 5310 5224','2026-02-23 05:49:11'),(19,'Department','Manila Health Department','Dr. Grace H. Padilla','Officer-in-Charge','(+63) 2 8527 4960','2026-02-23 05:49:11'),(20,'Department','Department of Public Services','Mr. Kenneth G. Amurao','Officer-In-Charge','(+63) 2 5310 1261','2026-02-23 05:49:11'),(21,'Department','Office of the City Treasurer','Mr. Paul Vega','City Treasurer','(+63) 2 8527 5020','2026-02-23 05:49:11'),(22,'Department','City Civil Registry Office','Atty. Jaime R. Tejero','Officer-in-Charge','(+63) 2 8405 0081','2026-02-23 05:49:11'),(23,'Department','Division of City Schools - Manila','Ms. Nerissa RR. Lomeda','Officer-in-Charge','(+63) 2 8527 5180','2026-02-23 05:49:11'),(24,'Department','Manila Disaster Risk Reduction Office','Mr. Arnel Eustacio M. Angeles','Director','(+63) 950 7003710','2026-02-23 05:49:11'),(25,'Hotline','Fire Station Hotlines',NULL,NULL,'Sta Mesa: 0917-635-8570 | San Lazaro: 0928-940-6032 | Sampaloc: 0905-692-3584 | Pandacan: 0950-429-2897','2026-02-23 05:49:11'),(26,'Hotline','Police Station Hotlines',NULL,NULL,'Sta Mesa Station 8 | PCP Bacood: 716-6525 | PCP Mendiola: 466-7346 | PCP Palanca: 735-0036 | PCP Plaza Avelino: 491-5752','2026-02-23 05:49:11'),(27,'Hotline','Emergency Hotlines',NULL,NULL,'City of Manila: 8568-6909 | 0932-665-2322 | 0950-700-3710','2026-02-23 05:49:11');
/*!40000 ALTER TABLE `chatbot_entries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `faqs`
--

DROP TABLE IF EXISTS `faqs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `faqs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `question` varchar(255) NOT NULL,
  `answer` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `faqs`
--

LOCK TABLES `faqs` WRITE;
/*!40000 ALTER TABLE `faqs` DISABLE KEYS */;
INSERT INTO `faqs` VALUES (1,'Where can I contact the City Administrator?','Office of the City Administrator','2026-02-23 05:48:58'),(2,'Where can I contact the Barangay Bureau?','Manila Barangay Bureau','2026-02-23 05:48:58'),(3,'Where can I contact the Department of Tourism Culture & Arts?','Department of Tourism Culture & Arts of Manila','2026-02-23 05:48:58'),(4,'Where can I contact the Health Department?','Manila Health Department','2026-02-23 05:48:58'),(5,'Where can I contact the Department of Public Services?','Department of Public Services','2026-02-23 05:48:58'),(6,'Where can I contact the City Treasurer?','Office of the City Treasurer','2026-02-23 05:48:58'),(7,'Where can I contact the Civil Registry Office?','City Civil Registry Office','2026-02-23 05:48:58'),(8,'Where can I contact the Division of City Schools?','Division of City Schools - Manila','2026-02-23 05:48:58'),(9,'Where can I contact the Disaster Risk Reduction Office?','Manila Disaster Risk Reduction Office','2026-02-23 05:48:58'),(10,'Where can I call for fire emergencies?','Fire Station Hotlines','2026-02-23 05:48:58'),(11,'Where can I call for police assistance?','Police Station Hotlines','2026-02-23 05:48:58'),(12,'Where can I call for emergency help?','Emergency Hotlines','2026-02-23 05:48:58');
/*!40000 ALTER TABLE `faqs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `feedback`
--

DROP TABLE IF EXISTS `feedback`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `feedback` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `rating` int(11) NOT NULL,
  `message` text NOT NULL,
  `date_submitted` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `feedback_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `feedback`
--

LOCK TABLES `feedback` WRITE;
/*!40000 ALTER TABLE `feedback` DISABLE KEYS */;
INSERT INTO `feedback` VALUES (30,66,5,'this barangay is good!','2026-04-26 07:48:10'),(31,67,1,'slow response on incident reporting','2026-04-26 07:49:43');
/*!40000 ALTER TABLE `feedback` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `incidents`
--

DROP TABLE IF EXISTS `incidents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `incidents` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `date_time` timestamp NOT NULL DEFAULT current_timestamp(),
  `type` varchar(50) NOT NULL,
  `location` varchar(255) NOT NULL,
  `details` text NOT NULL,
  `status` enum('Open','In Progress','Solved') DEFAULT 'Open',
  `risk` enum('High','Medium','Neutral','Minor') NOT NULL DEFAULT 'Minor',
  PRIMARY KEY (`id`),
  KEY `fk_incident_user` (`user_id`),
  CONSTRAINT `fk_incident_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=66 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `incidents`
--

LOCK TABLES `incidents` WRITE;
/*!40000 ALTER TABLE `incidents` DISABLE KEYS */;
INSERT INTO `incidents` VALUES (64,66,'2026-04-26 07:48:01','Shooting Incident','Sta Mesa','may nagbarilan sa kanto','Open','High'),(65,67,'2026-04-26 07:49:27','Vandalism','Sta Mesa','may mga nagsspray paint sa pader','Open','Medium');
/*!40000 ALTER TABLE `incidents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_resets`
--

DROP TABLE IF EXISTS `password_resets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `password_resets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `reset_code` varchar(10) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_resets`
--

LOCK TABLES `password_resets` WRITE;
/*!40000 ALTER TABLE `password_resets` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_resets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `first_name` varchar(50) NOT NULL,
  `last_name` varchar(50) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('superadmin','admin','resident') DEFAULT 'resident',
  `must_change_password` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `religion` varchar(100) DEFAULT NULL,
  `civil_status` varchar(50) DEFAULT NULL,
  `age` int(11) DEFAULT NULL,
  `gender` varchar(10) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `position` varchar(255) NOT NULL DEFAULT 'Barangay Resident',
  `phone` varchar(20) DEFAULT NULL,
  `birthdate` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=70 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (54,'System','Admin','superadmin@barangay.com','$2b$10$zyQoDOFJz/zhYbhg3Z406OfvtZGS2VvrUZbtm/GU6iCkPoLxmlQp6','superadmin',0,'2026-04-14 11:09:03',NULL,NULL,NULL,NULL,NULL,'System Super Admin',NULL,NULL),(66,'Adrian','Medrano','medrano.adrian.bsinfotech@gmail.com','$2b$10$VkX9XppQiYZONPlH3EiMlu0Q8wdxRPvdde5tzfIZrc654s8e9Q2ry','resident',0,'2026-04-26 07:44:33','Catholic','Single',21,'Male','Sta Mesa','Barangay Resident','09159327439','2004-06-10'),(67,'John Ralph','Galve','johnralphgalve722@gmail.com','$2b$10$hCXn3YZweL0n5m4P7Trpo.g10ISiWgl5G4hYIzL81Vhi1S1mBRxdG','resident',0,'2026-04-26 07:45:17','Catholic','Single',23,'Male','Sta Mesa','Barangay Resident','09666440718','2002-07-18'),(68,'Justin','Balais','balais.j.bsinfotech@gmail.com','$2b$10$boZmd3OemyfuN51aAxdouOGEUeK0OW.u2YphLuyfJWWTGz6vSF95m','admin',0,'2026-04-26 07:46:19','Catholic','Single',22,'Male','Sta Mesa','Barangay Admin','09274517284','2003-12-18'),(69,'Mhar Joseph','Mandane','mandane.mj.bsinfotech@gmail.com','$2b$10$BhwCCq5lLyS22BeV/qnJ2emUq2YVbRtOefrFLMVrP74zYGSoD1Joq','admin',0,'2026-04-26 07:47:17','Catholic','Single',21,'Male','Sta Mesa','Barangay Admin','09472659274','2004-08-18');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_general_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `set_default_position` BEFORE INSERT ON `users` FOR EACH ROW BEGIN
  IF NEW.role = 'resident' THEN
    SET NEW.position = 'Barangay Resident';
  ELSEIF NEW.role = 'admin' THEN
    SET NEW.position = 'Barangay Admin';
  ELSEIF NEW.role = 'superadmin' THEN
    SET NEW.position = 'System Super Admin';
  END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_general_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'NO_AUTO_VALUE_ON_ZERO' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `update_default_position` BEFORE UPDATE ON `users` FOR EACH ROW BEGIN
  IF NEW.role = 'resident' THEN
    SET NEW.position = 'Barangay Resident';
  ELSEIF NEW.role = 'admin' THEN
    SET NEW.position = 'Barangay Admin';
  ELSEIF NEW.role = 'superadmin' THEN
    SET NEW.position = 'System Super Admin';
  END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-08-06 16:13:34
