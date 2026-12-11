import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

let connection;
try {
  connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectTimeout: 3000,
  });
  await connection.query("SELECT 1");
  console.log("Database connection ready");
} catch (error) {
  console.error(`Database unavailable (${error.code || "unknown error"})`);
  process.exitCode = 1;
} finally {
  if (connection) await connection.end();
}
