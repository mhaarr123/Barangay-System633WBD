const mysql = require("mysql2/promise");
require("dotenv").config();

const TABLES = ["announcements", "chatbot_entries", "faqs", "feedback", "incidents", "password_resets"];

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  for (const tbl of TABLES) {
    try {
      // Check if id already auto_increment
      const [cols] = await conn.query(
        "SELECT EXTRA, COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = 'id'",
        [process.env.DB_NAME, tbl]
      );
      if (cols.length === 0) {
        console.log(`- ${tbl}: SKIP (no id column)`);
        continue;
      }
      if (String(cols[0].EXTRA).toLowerCase().includes("auto_increment")) {
        console.log(`- ${tbl}: already OK`);
        continue;
      }

      // Check for duplicate/null id values
      const [dup] = await conn.query(
        `SELECT COUNT(*) AS total, COUNT(DISTINCT id) AS distinct_count, COUNT(*) - COUNT(id) AS null_count FROM ${conn.escapeId(tbl)}`
      );
      const total = dup[0].total;
      const distinct = dup[0].distinct_count;
      const nullCount = dup[0].null_count;

      if (nullCount > 0 || distinct !== total) {
        console.log(`- ${tbl}: WARN existing data has ${nullCount} null + ${total - distinct} duplicate ids. Cannot safely auto-increment.`);
        // Regenerate ids sequentially
        await conn.query(`SET @rn := 0`);
        await conn.query(`UPDATE ${conn.escapeId(tbl)} SET id = (@rn := @rn + 1) ORDER BY id`);
        console.log(`  -> regenerated sequential ids for ${tbl}`);
      } else {
        console.log(`- ${tbl}: ${total} rows, ids clean`);
      }

      await conn.query(
        `ALTER TABLE ${conn.escapeId(tbl)} MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT, ADD PRIMARY KEY (id)`
      );
      console.log(`  ✅ fixed ${tbl}`);
    } catch (e) {
      console.log(`- ${tbl}: ERROR ${e.message}`);
    }
  }

  await conn.end();
})().catch((e) => {
  console.error("FATAL:", e.message);
  process.exit(1);
});
