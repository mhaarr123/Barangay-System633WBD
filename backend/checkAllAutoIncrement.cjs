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

  const [tables] = await conn.query(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?",
    [process.env.DB_NAME]
  );

  for (const t of tables) {
    const tbl = t.TABLE_NAME;
    const [cols] = await conn.query(
      "SELECT COLUMN_NAME, DATA_TYPE, EXTRA, COLUMN_KEY FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = 'id'",
      [process.env.DB_NAME, tbl]
    );
    if (cols.length === 0) {
      console.log(`- ${tbl}: NO 'id' column`);
      continue;
    }
    const c = cols[0];
    const ok = String(c.EXTRA).toLowerCase().includes("auto_increment");
    console.log(
      `- ${tbl}: id=${c.COLUMN_NAME} type=${c.DATA_TYPE} extra=${JSON.stringify(c.EXTRA)} key=${c.COLUMN_KEY} ${ok ? "✅ OK" : "❌ NEEDS FIX"}`
    );
  }

  await conn.end();
})().catch((e) => {
  console.error("ERR:", e.message);
  process.exit(1);
});
