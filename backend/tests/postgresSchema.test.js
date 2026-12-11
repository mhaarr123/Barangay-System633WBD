import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { postgresQuery } from "../db/client.js";

test("Supabase schema supports account, incident, and announcement queries", async () => {
  const db = new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated;");
    await db.exec(await fs.readFile(new URL("../db/postgres/schema.sql", import.meta.url), "utf8"));
    const user = await db.query(
      "INSERT INTO users (first_name, last_name, email, password, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, position",
      ["Test", "Admin", "test.admin@gmail.com", "hash", "admin"]
    );
    assert.equal(user.rows[0].position, "Barangay Admin");
    const id = user.rows[0].id;
    const upsert = `INSERT INTO admins (user_id, position)
      SELECT id, LEFT(position, 100) FROM users WHERE id = ? AND role IN ('admin', 'superadmin')
      ON CONFLICT (user_id) DO UPDATE SET position = EXCLUDED.position`;
    const upsertQuery = postgresQuery(upsert, [id]);
    await db.query(upsertQuery.text, upsertQuery.values);
    await db.query(upsertQuery.text, upsertQuery.values);
    const admins = await db.query("SELECT COUNT(*)::integer AS count FROM admins");
    assert.equal(admins.rows[0].count, 1);
    const incidentQuery = postgresQuery(
      "INSERT INTO incidents (user_id, type, location, details, risk, status) VALUES (?, ?, ?, ?, ?, ?)",
      [id, "Other", "Zone 64", "Test report", "Minor", "Open"]
    );
    await db.query(incidentQuery.text, incidentQuery.values);
    const monthly = await db.query(`SELECT TO_CHAR(date_time, 'Mon') AS month,
      EXTRACT(MONTH FROM date_time) AS month_num, COUNT(*) AS count
      FROM incidents GROUP BY EXTRACT(MONTH FROM date_time), TO_CHAR(date_time, 'Mon')`);
    assert.equal(Number(monthly.rows[0].count), 1);
  } finally {
    await db.close();
  }
});
