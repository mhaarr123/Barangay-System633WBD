import express from "express";
import multer from "multer";
import db from "../db/client.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";
import { archiveLimit, backupRecords, restoreRecords } from "../backup/postgresBackup.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: archiveLimit + 1, parts: 2 } });

router.use(authenticate, authorize("superadmin"), async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!process.env.BACKUP_ENCRYPTION_KEY) {
    return res.status(503).json({ error: "Configure BACKUP_ENCRYPTION_KEY on the API server first." });
  }
  try {
    const [rows] = await db.query("SELECT id FROM users WHERE id = ? AND role = 'superadmin'", [req.user.id]);
    if (!rows.length) return res.status(403).json({ error: "Super Admin access required." });
    next();
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const data = await backupRecords(db);
    auditLog("backup_created", req);
    res.attachment("barangay_records.pg.enc").send(data);
  } catch (error) {
    next(error);
  }
});

router.post("/restore", upload.single("file"), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: "Choose an encrypted backup." });
  const start = Date.now();
  try {
    auditLog("restore_started", req);
    await restoreRecords(db, req.file.buffer);
    auditLog("restore_completed", req);
    res.json({ durationMs: Date.now() - start });
  } catch (error) {
    next(error);
  }
});

router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError || error instanceof RangeError) {
    return res.status(413).json({ error: "Choose one archive up to 4 MB. Use Supabase for larger backups." });
  }
  if (error instanceof TypeError) return res.status(400).json({ error: "Invalid PostgreSQL backup or encryption key." });
  console.error("Record backup or restore failed", error.code);
  res.status(500).json({ error: "Could not complete the record backup or restore." });
});

export default router;
