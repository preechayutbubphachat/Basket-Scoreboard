ALTER TABLE users MODIFY COLUMN email VARCHAR(255) NULL,
  ADD COLUMN username VARCHAR(64) NULL,
  ADD COLUMN profile_image MEDIUMTEXT NULL,
  ADD UNIQUE KEY uq_users_username (username);
