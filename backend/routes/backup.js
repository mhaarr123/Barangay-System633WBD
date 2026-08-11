import express from "express";
import fs from "fs";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";
import { createEncryptedBackup, restoreEncryptedBackup } from "../backup/backupService.js";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");
const UPLOADS_DIR = path.join(PROJECT_ROOT, "backup_files", "uploads");
const BACKUP_FILES_DIR = path.join(PROJECT_ROOT, "backup_files");

[BACKUP_FILES_DIR, UPLOADS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (ext === ".enc" || file.originalname?.endsWith(".sql.enc")) {
    cb(null, true);
  } else {
    cb(new Error("Only .enc encrypted backup files are allowed"));
  }
};

const upload = multer({
  dest: UPLOADS_DIR,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter,
});

// POST /api/backup - create encrypted backup and download it
router.post("/", authenticate, authorize("superadmin"), async (req, res) => {
  try {
    const { encFilePath, encFileName } = await createEncryptedBackup();

    auditLog("backup_created", req, { encFileName });

    res.download(encFilePath, encFileName, (err) => {
      if (err && !res.headersSent) {
        console.error("Download error:", err);
      }
    });
  } catch (err) {
    console.error("Backup error:", err);
    const message = err.code === "ENOENT"
      ? "Backup tool (mysqldump) not found. Ensure MySQL is installed and mysqldump is in your PATH."
      : `Failed to create encrypted backup: ${err.message}`;
    res.status(500).json({ error: message });
  }
});

// POST /api/backup/restore - upload encrypted blob and restore
router.post(
  "/restore",
  authenticate,
  authorize("superadmin"),
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "Encrypted file is required" });

      const encFilePath = req.file.path;
      auditLog("restore_started", req, { fileName: req.file.originalname });

      let durationMs = null;
      try {
        const result = await restoreEncryptedBackup({ encFilePath });
        durationMs = result?.durationMs ?? null;
      } finally {
        try {
          fs.unlinkSync(encFilePath);
        } catch (_) {}
      }

      auditLog("restore_completed", req, { fileName: req.file.originalname });
      res.json({
        message: "Restore successful! Database has been rebuilt.",
        durationMs,
      });
    } catch (err) {
      console.error("Restore error:", err);
      const message = err.code === "ENOENT"
        ? "MySQL client not found. Ensure MySQL is installed and mysql CLI is in your PATH."
        : `Failed to restore encrypted backup: ${err.message}`;
      res.status(500).json({ error: message });
    }
  }
);

export default router;
