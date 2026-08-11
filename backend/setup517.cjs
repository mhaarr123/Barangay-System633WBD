const mysql = require("mysql2/promise");

(async () => {
  try {
    // Connect without database, using correct password on port 517
    const conn = await mysql.createConnection({
      host: "127.0.0.1",
      port: 517,
      user: "root",
      password: "mandane123@",
      connectTimeout: 5000,
    });
    console.log("CONNECTED to MySQL 26.7 on port 517 with mandane123@");

    // Check if barangay_db exists
    const [dbs] = await conn.query("SHOW DATABASES LIKE 'barangay_db'");
    console.log("barangay_db exists:", dbs.length > 0);

    if (dbs.length === 0) {
      await conn.query("CREATE DATABASE barangay_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
      console.log("CREATED barangay_db");
    }

    // List databases
    const [all] = await conn.query("SHOW DATABASES");
    console.log("Databases:", all.map((d) => Object.values(d)[0]).join(", "));

    await conn.end();
  } catch (e) {
    console.log("ERROR:", e.code, e.message);
  }
})();
