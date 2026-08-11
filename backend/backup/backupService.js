import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFile, execFileSync } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");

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
  const dir = path.join(PROJECT_ROOT, "backup_files");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getEncryptionKey() {
  const key = process.env.BACKUP_ENCRYPTION_KEY;
  if (!key) {
    throw new Error(
      "Missing BACKUP_ENCRYPTION_KEY in environment (.env). It must be a high-entropy string."
    );
  }
  return crypto.createHash("sha256").update(key).digest();
}

function encryptBufferAES256GCM(plainBuffer) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, authTag, encrypted]);
}

function decryptBufferAES256GCM(encBuffer) {
  const key = getEncryptionKey();
  if (encBuffer.length < 12 + 16) {
    throw new Error("Encrypted file is too small or corrupted.");
  }

  const iv = encBuffer.subarray(0, 12);
  const authTag = encBuffer.subarray(12, 28);
  const ciphertext = encBuffer.subarray(28);

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

async function dumpDatabaseToSqlFile({ sqlFilePath, dbName }) {
  const { DB_HOST, DB_USER, DB_PASSWORD } = process.env;

  const binDir = getMysqlBinDir();
  if (!binDir) {
    throw new Error(
      "mysqldump not found. Install MySQL/MariaDB tools or add the bin folder (e.g. C:\\xampp\\mysql\\bin) to PATH."
    );
  }

  const args = [
    `--host=${DB_HOST}`,
    `--port=${process.env.DB_PORT || 3306}`,
    `--user=${DB_USER}`,
    `--password=${DB_PASSWORD}`,
    "--databases",
    dbName,
    `--result-file=${sqlFilePath}`,
    "--single-transaction",
  ];

  await execFileAsync(resolveBin("mysqldump"), args);
}

async function runSqlFileOnDatabase({ sqlFilePath }) {
  const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

  const args = [
    `--host=${DB_HOST}`,
    `--port=${process.env.DB_PORT || 3306}`,
    `--user=${DB_USER}`,
    `--password=${DB_PASSWORD}`,
    DB_NAME,
  ];

  const sql = fs.readFileSync(sqlFilePath, "utf8");
  await execFileAsync(resolveBin("mysql"), args, { input: sql });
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

export async function restoreEncryptedBackup({ encFilePath }) {
  const backupDir = getBackupDir();
  const safeName = path.basename(encFilePath);
  const sqlFilePath = path.join(backupDir, `restore_${safeName}.sql`);

  const startedAt = Date.now();

  try {
    const encBuf = fs.readFileSync(encFilePath);
    const plainSqlBuf = decryptBufferAES256GCM(encBuf);
    fs.writeFileSync(sqlFilePath, plainSqlBuf);

    await runSqlFileOnDatabase({ sqlFilePath });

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

