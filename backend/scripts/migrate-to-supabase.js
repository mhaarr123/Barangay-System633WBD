import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import pg from "pg";
import { supabaseSsl } from "../db/postgres/ssl.js";

const tables = ["users", "admins", "announcements", "chatbot_entries", "faqs", "feedback", "incidents", "password_resets"];
const quote = (name) => `"${name.replaceAll('"', '""')}"`;
const apply = process.argv.includes("--apply");
const source = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

let target;
try {
  const counts = {};
  for (const table of tables) {
    const [[row]] = await source.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
    counts[table] = row.count;
  }
  console.log("Local MySQL row counts:", counts);
  if (!apply) {
    console.log("Dry run only. Set SUPABASE_MIGRATION_URL and rerun with --apply to create schema and transfer data.");
  } else {
    const url = process.env.SUPABASE_MIGRATION_URL;
    if (!url) throw new Error("SUPABASE_MIGRATION_URL is required for --apply");
    target = new pg.Client({ connectionString: url, ssl: supabaseSsl });
    await target.connect();
    await target.query("BEGIN");
    try {
    const schemaPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../db/postgres/schema.sql");
    await target.query(await fs.readFile(schemaPath, "utf8"));
    for (const table of tables) {
      const { rows } = await target.query(`SELECT COUNT(*)::integer AS count FROM ${quote(table)}`);
      if (rows[0].count !== 0) throw new Error(`Target table ${table} is not empty; migration stopped without changing its data`);
    }
    for (const table of tables) {
      const [rows] = await source.query(`SELECT * FROM \`${table}\``);
      for (const row of rows) {
        const columns = Object.keys(row);
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
        await target.query(
          `INSERT INTO ${quote(table)} (${columns.map(quote).join(", ")}) VALUES (${placeholders})`,
          Object.values(row)
        );
      }
      const idColumn = table === "admins" ? "admin_id" : "id";
      await target.query(`SELECT setval(pg_get_serial_sequence('${table}', '${idColumn}'), COALESCE((SELECT MAX(${quote(idColumn)}) FROM ${quote(table)}), 1), ${rows.length > 0})`);
      const { rows: verified } = await target.query(`SELECT COUNT(*)::integer AS count FROM ${quote(table)}`);
      if (verified[0].count !== rows.length) throw new Error(`Row count mismatch for ${table}`);
    }
      await target.query("COMMIT");
      console.log("Supabase migration completed. Counts matched for all tables.");
    } catch (error) {
      await target.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  await target?.end();
  await source.end();
}
