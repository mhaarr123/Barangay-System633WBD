import "dotenv/config";
import mysql from "mysql2/promise";
import pg from "pg";
import { supabaseSsl } from "./postgres/ssl.js";

export const isPostgres = Boolean(process.env.DATABASE_URL);

function pgParameters(sql) {
  let index = 0;
  let quote = null;
  let output = "";
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];
    if (quote) {
      output += char;
      if (char === quote) {
        if (sql[i + 1] === quote) output += sql[++i];
        else quote = null;
      }
    } else if (char === "'" || char === '"') {
      quote = char;
      output += char;
    } else if (char === "?") {
      output += `$${++index}`;
    } else {
      output += char;
    }
  }
  return output;
}

export function postgresQuery(sql, params = []) {
  return { text: pgParameters(sql), values: params };
}

function wrapPg(client) {
  return {
    async query(sql, params = []) {
      const result = await client.query(postgresQuery(sql, params));
      if (result.command === "SELECT" || result.command === "SHOW" || result.command === "WITH") {
        return [result.rows];
      }
      return [{ affectedRows: result.rowCount, insertId: result.rows[0]?.id }];
    },
    beginTransaction: () => client.query("BEGIN"),
    commit: () => client.query("COMMIT"),
    rollback: () => client.query("ROLLBACK"),
    release: () => client.release(),
  };
}

let pool;
if (isPostgres) {
  pg.types.setTypeParser(20, Number);
  const pgPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: supabaseSsl,
    max: process.env.VERCEL || process.env.NETLIFY ? 1 : 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
  });
  pool = {
    query: (sql, params = []) => wrapPg(pgPool).query(sql, params),
    async getConnection() { return wrapPg(await pgPool.connect()); },
  };
} else {
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });
}

export default pool;
