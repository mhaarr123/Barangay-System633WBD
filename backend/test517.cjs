const mysql = require("mysql2/promise");

(async () => {
  const candidates = [
    { label: "mandane123@", password: "mandane123@" },
    { label: "empty", password: "" },
    { label: "root", password: "root" },
    { label: "password", password: "password" },
  ];

  for (const c of candidates) {
    try {
      const conn = await mysql.createConnection({
        host: "127.0.0.1",
        port: 517,
        user: "root",
        password: c.password,
        database: "barangay_db",
        connectTimeout: 5000,
      });
      console.log("WORKS ->", c.label, "| password:", JSON.stringify(c.password));
      const [r] = await conn.query("SELECT DATABASE() as db, VERSION() as v");
      console.log("  db:", r[0].db, "| version:", r[0].v);
      await conn.end();
    } catch (e) {
      console.log("FAILS ->", c.label, "|", e.code || e.message.slice(0, 60));
    }
  }
})();
