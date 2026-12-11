INSERT INTO admins (user_id, position)
SELECT u.id, LEFT(u.position, 100)
FROM users u
LEFT JOIN admins a ON a.user_id = u.id
WHERE u.role IN ('admin', 'superadmin') AND a.user_id IS NULL;
