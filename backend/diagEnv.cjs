require("dotenv").config();
const keys = ["DB_HOST", "DB_PORT", "DB_USER", "DB_PASSWORD", "DB_NAME"];
for (const k of keys) {
  const v = process.env[k];
  console.log(`${k}=${JSON.stringify(v)}`);
}
