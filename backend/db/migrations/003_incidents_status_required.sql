ALTER TABLE incidents MODIFY COLUMN status ENUM('Open', 'In Progress', 'Solved') NOT NULL DEFAULT 'Open';
