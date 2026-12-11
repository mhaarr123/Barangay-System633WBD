CREATE INDEX idx_password_resets_lookup ON password_resets (email, reset_code, created_at);
