-- =============================================================
-- ProfiCMS database schema
-- Target: MariaDB 10.4+ / MySQL compatible
-- Import into the application database selected in phpMyAdmin (local: proficms; hosting: use the database name assigned by the provider).
--
-- This file creates the five tables used by the current ProfiCMS
-- frontend/API. It contains STRUCTURE ONLY (no real user data,
-- messages, uploaded file records, or passwords).
--
-- Select/create the database before importing this file. It creates tables only and does not drop existing tables.
-- =============================================================

-- -------------------------------------------------------------
-- 1. users: owner/admin login accounts
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password` VARCHAR(255) NOT NULL COMMENT 'Store password_hash() output only',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 2. profile_sections: editable public profile sections
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `profile_sections` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `section_name` VARCHAR(100) NOT NULL,
  `title` VARCHAR(180) NOT NULL DEFAULT '',
  `content` LONGTEXT DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  PRIMARY KEY (`id`),
  KEY `idx_profile_sections_status` (`status`),
  KEY `idx_profile_sections_order` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 3. projects: portfolio projects and publication status
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `projects` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(180) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `image_path` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_projects_status` (`status`),
  KEY `idx_projects_order` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 4. media: uploaded image metadata
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `media` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(255) NOT NULL,
  `is_profile_photo` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_media_profile_photo` (`is_profile_photo`),
  KEY `idx_media_order` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------
-- 5. messages: visitor contact form submissions / owner inbox
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `messages` (
  `id` INT(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `subject` VARCHAR(180) NOT NULL,
  `message` TEXT NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_messages_read_created` (`is_read`, `created_at`),
  KEY `idx_messages_order` (`created_at`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- End of ProfiCMS schema. No real records are inserted here.
