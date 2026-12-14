-- ProfiCMS T1 feature migration (MariaDB 10.4 / MySQL compatible)
-- Select the intended ProfiCMS database in phpMyAdmin and run this migration once.
-- Existing rows are kept and receive the default status 'published'.

ALTER TABLE profile_sections
  ADD COLUMN IF NOT EXISTS status ENUM('draft', 'published') NOT NULL DEFAULT 'published';

ALTER TABLE profile_sections
  MODIFY COLUMN content LONGTEXT NULL;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS status ENUM('draft', 'published') NOT NULL DEFAULT 'published';

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS image_path VARCHAR(255) NULL;

-- Keep the table name required by the assignment. The IF NOT EXISTS clauses
-- also support a previously-created but incomplete messages table.
CREATE TABLE IF NOT EXISTS messages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE messages ADD COLUMN IF NOT EXISTS name VARCHAR(100) NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS email VARCHAR(150) NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS subject VARCHAR(180) NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS message TEXT NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE media
  ADD COLUMN IF NOT EXISTS is_profile_photo TINYINT(1) NOT NULL DEFAULT 0;
