-- =============================================================
-- ProfiCMS seed data
-- Target: MariaDB 10.4+ / MySQL compatible
--
-- Purpose:
--   Adds a small set of DEMONSTRATION profile sections and one
--   sample project when they do not already exist.
--
-- Safety:
--   - Does not create or overwrite admin accounts/passwords.
--   - Does not insert fake contact messages.
--   - Does not insert media rows without real uploaded files.
--   - Does not overwrite existing sections or projects.
--   - Safe to run more than once (checks by section_name/title).
--
-- Select the same application database and run after schema.sql on a fresh installation.
-- Replace this sample content with the owner's real information.
-- =============================================================
-- -------------------------------------------------------------
-- 1. Sample public profile sections
-- section_name values match the current PublicProfile component:
-- about, education, skills, experience.
-- -------------------------------------------------------------

INSERT INTO `profile_sections` (`section_name`, `title`, `content`, `status`)
SELECT 'about', 'A little about me',
       '<p>This is sample introduction content for ProfiCMS. Replace it with the owner''s real profile, interests, and professional focus.</p>',
       'published'
WHERE NOT EXISTS (
  SELECT 1 FROM `profile_sections` WHERE `section_name` = 'about'
);

INSERT INTO `profile_sections` (`section_name`, `title`, `content`, `status`)
SELECT 'education', 'Education',
       '<p>Add educational background, institution, study program, and relevant academic activities here.</p>',
       'published'
WHERE NOT EXISTS (
  SELECT 1 FROM `profile_sections` WHERE `section_name` = 'education'
);

INSERT INTO `profile_sections` (`section_name`, `title`, `content`, `status`)
SELECT 'skills', 'Skills & tools',
       '<p>Add technical skills, tools, programming languages, and areas of interest here.</p>',
       'published'
WHERE NOT EXISTS (
  SELECT 1 FROM `profile_sections` WHERE `section_name` = 'skills'
);

INSERT INTO `profile_sections` (`section_name`, `title`, `content`, `status`)
SELECT 'experience', 'Experience',
       '<p>Add relevant experience, projects, organizations, and responsibilities here.</p>',
       'published'
WHERE NOT EXISTS (
  SELECT 1 FROM `profile_sections` WHERE `section_name` = 'experience'
);

-- -------------------------------------------------------------
-- 2. One sample portfolio project
-- No image_path is provided because there is no matching uploaded
-- file yet. Add an image through the Media Manager if required.
-- -------------------------------------------------------------

INSERT INTO `projects` (`title`, `description`, `status`, `image_path`)
SELECT 'ProfiCMS — Personal Content Management System',
       'A profile website and content management system built with React, Tailwind CSS, PHP REST API, and MariaDB. The owner can manage profile sections, portfolio projects, media, publication status, and visitor messages through an admin dashboard.',
       'published',
       NULL
WHERE NOT EXISTS (
  SELECT 1 FROM `projects`
  WHERE `title` = 'ProfiCMS — Personal Content Management System'
);

-- End of seed data.
