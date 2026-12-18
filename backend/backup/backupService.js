import fs from "fs";
import path from "path";
import crypto from "crypto";
import os from "os";
import { execFile, execFileSync, spawn } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

const CANDIDATE_DIRS = [
  "C:/xampp/mysql/bin",
  "C:/wamp64/bin/mysql",
  "C:/wamp/bin/mysql",
  "C:/Program Files/MySQL",
  "C:/MySQL",
  "C:/laragon/bin/mysql",
];

function findMysqlBin() {
  try {
    execFileSync("mysqldump", ["--version"], { stdio: "ignore" });
    return "";
  } catch (_) {
    // not on PATH, search common install dirs
  }

  const env = process.env.PATH || "";
  const expanded = env.split(";").map((p) => p.trim()).filter(Boolean);
  const paths = [...expanded];

  if (process.env.PROGRAMFILES) {
    paths.push(path.join(process.env.PROGRAMFILES, "MySQL"));
  }
  if (process.env["ProgramFiles(x86)"]) {
    paths.push(path.join(process.env["ProgramFiles(x86)"], "MySQL"));
  }
  paths.push(...CANDIDATE_DIRS);

  for (const dir of paths) {
    for (const bin of ["mysqldump.exe", "mysqldump", "mysql.exe", "mysql"]) {
      const candidate = path.join(dir, bin);
      if (fs.existsSync(candidate)) {
        return dir;
      }
    }
  }

  const subDirs = [];
  for (const base of paths) {
    if (!fs.existsSync(base)) continue;
    try {
      const entries = fs.readdirSync(base);
      for (const entry of entries) {
        const full = path.join(base, entry);
        if (fs.statSync(full).isDirectory()) {
          subDirs.push(path.join(full, "bin"));
        }
      }
    } catch (_) {}
  }
  for (const dir of subDirs) {
    for (const bin of ["mysqldump.exe", "mysqldump", "mysql.exe", "mysql"]) {
      const candidate = path.join(dir, bin);
      if (fs.existsSync(candidate)) {
        return dir;
      }
    }
  }

  return "";
}

let mysqlBinDir = null;

function getMysqlBinDir() {
  if (mysqlBinDir !== null) return mysqlBinDir;
  mysqlBinDir = findMysqlBin();
  return mysqlBinDir;
}

// Expose for server startup checks (reuses auto-detection of MySQL bin dir)
export function isMysqlCliAvailable(bin) {
  const dir = getMysqlBinDir();
  if (dir) return true; // bin dir found, assume both tools present
  try {
    execFileSync(bin, ["--version"], { stdio: "ignore" });
    return true;
  } catch (_) {
    return false;
  }
}

function resolveBin(bin) {
  const dir = getMysqlBinDir();
  return dir ? path.join(dir, bin) : bin;
}

function getBackupDir() {
  const dir = process.env.BACKUP_DIR || path.join(os.homedir(), ".codex", "backups", "Barangay-System633WBD");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getEncryptionKey(key = process.env.BACKUP_ENCRYPTION_KEY) {
  if (!key) {
    throw new Error(
      "Missing BACKUP_ENCRYPTION_KEY in environment (.env). It must be a high-entropy string."
    );
  }
  return crypto.createHash("sha256").update(key).digest();
}

export function encryptBufferAES256GCM(plainBuffer) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]);
}

export function decryptBufferAES256GCM(encBuffer) {
  if (encBuffer.length < 12 + 16) {
    throw new Error("Encrypted file is too small or corrupted.");
  }

  const iv = encBuffer.subarray(0, 12);
  const authTag = encBuffer.subarray(12, 28);
  const ciphertext = encBuffer.subarray(28);

  const keys = [process.env.BACKUP_ENCRYPTION_KEY, process.env.LEGACY_BACKUP_ENCRYPTION_KEY]
    .filter(Boolean);
  for (const key of keys) {
    try {
      const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(key), iv);
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
      // Older archives may use the previous key.
    }
  }
  throw new Error("Backup authentication failed. Check the encryption key or file integrity.");
}

// Dumps can contain a definer from the server where they were created. Creating
// that object as another account requires SUPER even when the restore account
// has full privileges on the target database. Keep SQL SECURITY DEFINER intact:
// it still applies, but the object is owned by the account running the restore.
export function prepareSqlForRestore(buffer) {
  // latin1 gives a byte-for-byte round trip while the SQL syntax stays ASCII.
  const lines = buffer.toString("latin1").split(/(\r?\n)/);
  const account = String.raw`(?:\x60(?:\x60\x60|[^\x60])*\x60|'(?:''|[^'])*'|"(?:""|[^"])*"|[^\s@*]+)\s*@\s*(?:\x60(?:\x60\x60|[^\x60])*\x60|'(?:''|[^'])*'|"(?:""|[^"])*"|[^\s*]+)`;
  const versionedDefiner = new RegExp(String.raw`/\*!\d{5}\s+DEFINER\s*=\s*${account}\s*\*/`, "gi");
  const plainDefiner = new RegExp(String.raw`\bDEFINER\s*=\s*${account}`, "gi");
  let removed = 0;
  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i];
    if (!/^\s*(?:CREATE\b|\/\*!\d{5}\s+CREATE\b)/i.test(line)) continue;
    const withoutVersioned = line.replace(versionedDefiner, () => { removed++; return ""; });
    const object = /\b(?:TRIGGER|VIEW|PROCEDURE|FUNCTION|EVENT)\b/i.exec(withoutVersioned);
    const headerEnd = object ? object.index : withoutVersioned.length;
    const header = withoutVersioned.slice(0, headerEnd).replace(plainDefiner, () => { removed++; return ""; });
    lines[i] = header + withoutVersioned.slice(headerEnd);
    if (/\bDEFINER\s*=/.test(header)) {
      throw new Error("Backup contains an unsupported object definer; restore was not started");
    }
  }
  return { sql: Buffer.from(lines.join(""), "latin1"), removedDefiners: removed };
}

async function withMysqlOptions(run) {
  const temporaryDir = fs.mkdtempSync(path.join(os.tmpdir(), "barangay-mysql-"));
  const optionsPath = path.join(temporaryDir, "client.cnf");
  const user = process.env.DB_MAINT_USER || process.env.DB_USER;
  const password = process.env.DB_MAINT_PASSWORD ?? process.env.DB_PASSWORD ?? "";
  const quote = (value) => `"${String(value ?? "").replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
  try {
    fs.writeFileSync(optionsPath, `[client]\nhost=${quote(process.env.DB_HOST)}\nport=${process.env.DB_PORT || 3306}\nuser=${quote(user)}\npassword=${quote(password)}\ndefault-character-set=utf8mb4\n`, { mode: 0o600 });
    return await run(optionsPath);
  } finally {
    fs.rmSync(temporaryDir, { recursive: true, force: true });
  }
}

async function dumpDatabaseToSqlFile({ sqlFilePath, dbName }) {

  const binDir = getMysqlBinDir();
  if (!binDir) {
    throw new Error(
      "mysqldump not found. Install MySQL/MariaDB tools or add the bin folder (e.g. C:\\xampp\\mysql\\bin) to PATH."
    );
  }

  const args = [
    "--single-transaction",
    `--result-file=${sqlFilePath}`,
    dbName,
  ];

  await withMysqlOptions((optionsPath) =>
    execFileAsync(resolveBin("mysqldump"), [`--defaults-extra-file=${optionsPath}`, ...args])
  );
}

async function runSqlFileOnDatabase({ sqlFilePath, targetDbName }) {
  const sql = fs.readFileSync(sqlFilePath, "utf8");
  if (/^\s*(?:CREATE|DROP|ALTER)\s+DATABASE\b|^\s*USE\s+\S+/im.test(sql)) {
    throw new Error("Backup contains database-switching statements and cannot be restored safely");
  }

  await withMysqlOptions((optionsPath) => new Promise((resolve, reject) => {
    const child = spawn(resolveBin("mysql"), [`--defaults-extra-file=${optionsPath}`, targetDbName], {
      stdio: ["pipe", "ignore", "pipe"],
    });
    let errorOutput = "";
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      if (error) reject(error);
      else resolve();
    };
    child.stderr.on("data", (chunk) => {
      errorOutput = (errorOutput + chunk.toString()).slice(-4096);
    });
    child.on("error", finish);
    child.on("close", (code) => finish(code === 0 ? null : new Error(errorOutput || `mysql exited with code ${code}`)));
    const input = fs.createReadStream(sqlFilePath);
    input.on("error", (error) => {
      child.kill();
      finish(error);
    });
    child.stdin.on("error", (error) => {
      if (error.code !== "EPIPE") finish(error);
    });
    input.pipe(child.stdin);
  }));
}


export async function createEncryptedBackup() {
  const dbName = process.env.DB_NAME;
  if (!dbName) throw new Error("DB_NAME is missing in environment");

  const backupDir = getBackupDir();
  const ts = new Date().toISOString().replace(/[:.]/g, "-");

  const sqlFilePath = path.join(backupDir, `barangay_db_${ts}.sql`);
  const encFilePath = path.join(backupDir, `barangay_db_${ts}.sql.enc`);

  try {
    await dumpDatabaseToSqlFile({ sqlFilePath, dbName });

    const plainSql = fs.readFileSync(sqlFilePath);
    const enc = encryptBufferAES256GCM(plainSql);
    fs.writeFileSync(encFilePath, enc);

    fs.unlinkSync(sqlFilePath);

    return {
      encFilePath,
      encFileName: path.basename(encFilePath),
    };
  } catch (err) {
    try {
      if (fs.existsSync(sqlFilePath)) fs.unlinkSync(sqlFilePath);
    } catch (_) {}
    throw err;
  }
}

export async function restoreEncryptedBackup({ encFilePath, targetDbName = process.env.DB_NAME }) {
  const backupDir = getBackupDir();
  const safeName = path.basename(encFilePath);
  const sqlFilePath = path.join(backupDir, `restore_${safeName}.sql`);

  const startedAt = Date.now();

  try {
    const encBuf = fs.readFileSync(encFilePath);
    const plainSqlBuf = decryptBufferAES256GCM(encBuf);
    const prepared = prepareSqlForRestore(plainSqlBuf);
    fs.writeFileSync(sqlFilePath, prepared.sql);

    await runSqlFileOnDatabase({ sqlFilePath, targetDbName });

    fs.unlinkSync(sqlFilePath);

    const elapsedMs = Date.now() - startedAt;
    return { durationMs: elapsedMs };
  } catch (err) {
    try {
      if (fs.existsSync(sqlFilePath)) fs.unlinkSync(sqlFilePath);
    } catch (_) {}
    throw err;
  }
}

