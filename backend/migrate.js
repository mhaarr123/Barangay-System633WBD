import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import mysql from "mysql2/promise";
import { fileURLToPath } from "node:url";

dotenv.config();

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "db", "migrations");
const db = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_MAINT_USER || process.env.DB_USER,
  password: process.env.DB_MAINT_PASSWORD ?? process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  multipleStatements: true,
});

try {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(180) NOT NULL PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);

  const files = (await fs.readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
  for (const file of files) {
    const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
    const checksum = crypto.createHash("sha256").update(sql).digest("hex");
    const [rows] = await db.query("SELECT checksum FROM schema_migrations WHERE version = ?", [file]);
    if (rows.length) {
      if (rows[0].checksum !== checksum) throw new Error(`Applied migration changed: ${file}`);
      console.log(`Already applied: ${file}`);
      continue;
    }
    await db.query(sql);
    await db.query("INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)", [file, checksum]);
    console.log(`Applied: ${file}`);
  }
} finally {
  await db.end();
}
