import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { postgresQuery } from "../db/client.js";
import { backupRecords, restoreRecords } from "../backup/postgresBackup.js";

test("encrypted record backups preserve linked rows, identities and rollback on failure", async (t) => {
  const oldKey = process.env.BACKUP_ENCRYPTION_KEY;
  process.env.BACKUP_ENCRYPTION_KEY = "temporary-test-key";
  const pg = new PGlite();
  t.after(async () => {
    if (oldKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
    else process.env.BACKUP_ENCRYPTION_KEY = oldKey;
    await pg.close();
  });
  const db = { getConnection: async () => ({
    beginTransaction: () => pg.exec("BEGIN"),
    commit: () => pg.exec("COMMIT"),
    rollback: () => pg.exec("ROLLBACK"),
    release() {},
    async query(sql, params) {
      const { text, values } = postgresQuery(sql, params);
      return [(await pg.query(text, values)).rows];
    }
  }) };
  await pg.exec("CREATE ROLE anon; CREATE ROLE authenticated;");
  await pg.exec(await fs.readFile(new URL("../db/postgres/schema.sql", import.meta.url), "utf8"));
  await pg.exec(`INSERT INTO users (id, first_name,last_name,email,password,role,birthdate)
    VALUES (42,'Ana','Cruz','test@example.com','hash','superadmin','2000-02-03');
    INSERT INTO admins (user_id) VALUES (42);`);
  const archive = await backupRecords(db);
  assert.equal(archive.includes("test@example.com"), false);
  await pg.exec("UPDATE users SET first_name='Changed'");
  const invalid = Buffer.from(archive);
  invalid[30] ^= 1;
  await assert.rejects(restoreRecords(db, invalid), /valid PostgreSQL/);
  await pg.exec("ALTER TABLE users ADD CONSTRAINT test_failure CHECK (first_name <> 'Ana')");
  await assert.rejects(restoreRecords(db, archive), /test_failure/);
  assert.equal((await pg.query("SELECT first_name FROM users")).rows[0].first_name, "Changed");
  await pg.exec("ALTER TABLE users DROP CONSTRAINT test_failure");
  await restoreRecords(db, archive);
  assert.deepEqual((await pg.query("SELECT first_name, birthdate::text FROM users JOIN admins ON users.id=admins.user_id")).rows,
    [{first_name:"Ana",birthdate:"2000-02-03"}]);
  assert.equal(Number((await pg.query("SELECT nextval('users_id_seq') AS id")).rows[0].id), 43);
});
