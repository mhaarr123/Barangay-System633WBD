import { encryptBufferAES256GCM, decryptBufferAES256GCM } from "./backupService.js";

// Parents precede children. Never take SQL identifiers from an uploaded archive.
const tables = ["users", "admins", "announcements", "chatbot_entries", "faqs", "feedback", "incidents"];
const format = "barangay-postgres-v1";
export const archiveLimit = 4_000_000;

async function transaction(db, readOnly, work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    if (readOnly) await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY");
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function backupRecords(db) {
  return transaction(db, true, async (connection) => {
    const records = {};
    for (const table of tables) {
      // JSON conversion in PostgreSQL preserves dates and timestamp precision.
      const [rows] = await connection.query(`SELECT to_jsonb(t) AS record FROM public.${table} t`);
      records[table] = rows.map(row => row.record);
    }
    const encrypted = encryptBufferAES256GCM(Buffer.from(JSON.stringify({ format, records })));
    if (encrypted.length > archiveLimit) {
      throw new RangeError("Use Supabase backups for archives larger than 4 MB.");
    }
    return encrypted;
  });
}

export async function restoreRecords(db, buffer) {
  let records;
  try {
    const archive = JSON.parse(decryptBufferAES256GCM(buffer).toString("utf8"));
    records = archive.records;
    if (archive.format !== format || !tables.every(table => Array.isArray(records[table])) ||
        !records.users.some(user => user.role === "superadmin")) throw new Error();
  } catch {
    throw new TypeError("Choose a valid PostgreSQL record backup encrypted with this server’s key.");
  }

  await transaction(db, false, async (connection) => {
    // Clear temporary reset codes so they cannot be reused after restoring accounts.
    await connection.query(`TRUNCATE ${tables.map(t => "public." + t).join(", ")}, public.password_resets RESTART IDENTITY`);
    for (const table of tables) {
      const id = table === "admins" ? "admin_id" : "id";
      await connection.query(
        `INSERT INTO public.${table} SELECT * FROM jsonb_populate_recordset(NULL::public.${table}, ?::jsonb)`,
        [JSON.stringify(records[table])]
      );
      await connection.query(
        `SELECT setval(pg_get_serial_sequence('public.${table}', '${id}'), COALESCE(MAX(${id}), 1), COUNT(*) > 0) FROM public.${table}`
      );
    }
  });
}
