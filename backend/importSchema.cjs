const { execFile } = require("child_process");
const path = require("path");

const mysqlBin = "C:\\Program Files\\MySQL\\MySQL Server 26.7\\bin\\mysql.exe";
const sqlFile = path.join(__dirname, "db", "barangay_db.sql");

const args = [
  "--host=127.0.0.1",
  "--port=517",
  "--user=root",
  "--password=mandane123@",
  "--default-character-set=utf8mb4",
  "barangay_db",
];

const child = execFile(mysqlBin, args, { maxBuffer: 200 * 1024 * 1024 }, (err, stdout, stderr) => {
  if (err) {
    console.error("IMPORT FAIL:", stderr || err.message);
    process.exit(1);
  }
  console.log("SCHEMA IMPORT OK");
  console.log(stdout);
  process.exit(0);
});

// Stream the SQL file into mysql stdin
const fs = require("fs");
fs.createReadStream(sqlFile).pipe(child.stdin);
