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
  const [cols] = await conn.query("SHOW COLUMNS FROM users");
  console.table(cols.map((c) => ({ Field: c.Field, Type: c.Type, Null: c.Null, Default: c.Default, Extra: c.Extra })));
  await conn.end();
})().catch((e) => {
  console.error("ERR:", e.message);
  process.exit(1);
});
