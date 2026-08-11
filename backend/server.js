import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import helmet from "helmet";
import { rateLimiter } from "./middleware/rateLimiter.js";

dotenv.config();

import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import incidentsRoutes from "./routes/incidents.js";
import feedbackRoutes from "./routes/feedback.js";
import announcementsRoutes from "./routes/announcements.js";
import backupRoutes from "./routes/backup.js";
import { isMysqlCliAvailable } from "./backup/backupService.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.warn(
    "WARNING: JWT_SECRET is missing or too short. Set a strong secret (32+ chars) in .env."
  );
}


// ✅ Create MySQL connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test DB connection
(async () => {
  try {
    const conn = await db.getConnection();
    console.log("✅ Database connected successfully");
    conn.release();
  } catch (err) {
    console.error("❌ Database connection failed:", err.message);
  }

// ✅ Validate backup environment prerequisites
  // DB_PASSWORD may legitimately be empty (XAMPP default root has no password)
  const requiredBackupEnv = ["BACKUP_ENCRYPTION_KEY", "DB_NAME", "DB_HOST", "DB_USER"];
  const missingEnv = requiredBackupEnv.filter((key) => !process.env[key]);

  if (missingEnv.length > 0) {
    console.warn(`⚠️ Backup/Restore may fail: Missing env vars: ${missingEnv.join(", ")}`);
    console.warn("   Set them in your .env file before using Backup & Restore features.");
  } else {
    console.log("✅ Backup/Restore env vars are configured");
  }

  // ✅ Check if mysqldump and mysql CLI are accessible (uses auto-detection incl. XAMPP bin)
  if (isMysqlCliAvailable("mysqldump")) {
    console.log("✅ mysqldump CLI found (required for backup)");
  } else {
    console.warn("⚠️ mysqldump not found in PATH. Backup will fail unless MySQL tools are installed.");
    console.warn("   For XAMPP users: Add MySQL bin folder to PATH, e.g., C:\\xampp\\mysql\\bin");
  }

  if (isMysqlCliAvailable("mysql")) {
    console.log("✅ mysql CLI found (required for restore)");
  } else {
    console.warn("⚠️ mysql CLI not found in PATH. Restore will fail unless MySQL tools are installed.");
    console.warn("   For XAMPP users: Add MySQL bin folder to PATH, e.g., C:\\xampp\\mysql\\bin");
  }
})();

const app = express();

// Allow all origins (including file:// and localhost dev servers) since this is a
// development app opened directly from disk. Never restrict CORS in dev.
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(helmet());

const strictLimiter = rateLimiter({ windowMs: 15 * 60 * 1000, max: 100 });
// Generous limit for auth routes so legitimate users are not blocked by repeated
// login attempts (e.g. during development/testing all requests come from one IP).
const authLimiter = rateLimiter({ windowMs: 15 * 60 * 1000, max: 1000, message: "Too many login attempts. Try again later." });
const uploadLimiter = rateLimiter({ windowMs: 60 * 60 * 1000, max: 30, message: "Too many upload requests. Try again later." });

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", strictLimiter, usersRoutes);
app.use("/api/incidents", strictLimiter, incidentsRoutes);
app.use("/api/feedback", strictLimiter, feedbackRoutes);
app.use("/api/announcements", strictLimiter, announcementsRoutes);
app.use("/api/backup", uploadLimiter, backupRoutes);


// ✅ FAQ route
app.get("/api/faqs", async (req, res) => {
  try {
    const [results] = await db.query("SELECT id, question, answer FROM faqs");
    res.json(results);
  } catch (err) {
    console.error("❌ Error fetching FAQs:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

// ✅ Chatbot entries route
app.get("/api/chatbot", async (req, res) => {
  try {
    const [results] = await db.query(
      "SELECT id, category, title, head, designation, contact FROM chatbot_entries"
    );
    res.json(results);
  } catch (err) {
    console.error("❌ Error fetching chatbot entries:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

// ✅ FAQs joined with hotline numbers
app.get("/api/faqs-with-hotlines", async (req, res) => {
  try {
    const sql = `
      SELECT f.id, f.question, f.answer, c.contact
      FROM faqs f
      LEFT JOIN chatbot_entries c
      ON f.answer = c.title
    `;
    const [results] = await db.query(sql);
    res.json(results);
  } catch (err) {
    console.error("❌ Error fetching FAQs with hotlines:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

// ✅ Global error handler
app.use((err, req, res, next) => {
  console.error("❌ Unexpected error:", err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
