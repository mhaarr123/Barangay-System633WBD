ALTER TABLE users MODIFY COLUMN role ENUM('superadmin', 'admin', 'resident') NOT NULL DEFAULT 'resident';
