const mysql = require("mysql2/promise");
require("dotenv").config();

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  // Make id AUTO_INCREMENT PRIMARY KEY
  await conn.query("ALTER TABLE users MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT, ADD PRIMARY KEY (id)");
  console.log("✅ users.id set to AUTO_INCREMENT PRIMARY KEY");

  // Verify
  const [cols] = await conn.query(
    "SELECT COLUMN_NAME, EXTRA, COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND COLUMN_NAME = 'id'",
    [process.env.DB_NAME]
  );
  console.log("id column:", cols[0]);

  await conn.end();
})().catch((e) => {
  console.error("ERR:", e.message);
  process.exit(1);
});
