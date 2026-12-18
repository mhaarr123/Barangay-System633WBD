import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimiter } from "./middleware/rateLimiter.js";
import db, { isPostgres } from "./db/client.js";

import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import incidentsRoutes from "./routes/incidents.js";
import feedbackRoutes from "./routes/feedback.js";
import announcementsRoutes from "./routes/announcements.js";
import weatherRoutes from "./routes/weather.js";
import { isMysqlCliAvailable } from "./backup/backupService.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.warn(
    "WARNING: JWT_SECRET is missing or too short. Set a strong secret (32+ chars) in .env."
  );
}


// Test DB connection
if (!process.env.VERCEL && !process.env.NETLIFY) (async () => {
  try {
    const conn = await db.getConnection();
    console.log("✅ Database connected successfully");
    conn.release();
  } catch (err) {
    console.error("❌ Database connection failed:", err.message);
  }

// ✅ Validate backup environment prerequisites
  // DB_PASSWORD may legitimately be empty (XAMPP default root has no password)
  if (!isPostgres) {
    const requiredBackupEnv = ["BACKUP_ENCRYPTION_KEY", "DB_NAME", "DB_HOST", "DB_USER"];
    const missingEnv = requiredBackupEnv.filter((key) => !process.env[key]);
    if (missingEnv.length > 0) {
      console.warn(`⚠️ Backup/Restore may fail: Missing env vars: ${missingEnv.join(", ")}`);
      console.warn("   Set them in your .env file before using Backup & Restore features.");
    } else {
      console.log("✅ Backup/Restore env vars are configured");
    }

    // Check if mysqldump and mysql CLI are accessible (including XAMPP installs).
    for (const command of ["mysqldump", "mysql"]) {
      if (isMysqlCliAvailable(command)) {
        console.log(`✅ ${command} CLI found`);
      } else {
        console.warn(`⚠️ ${command} CLI not found. Local backup or restore may fail.`);
      }
    }
  }
})();

const app = express();

const allowedOrigins = new Set((process.env.FRONTEND_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((value) => value.trim()).filter(Boolean));
app.use(
  cors({
    exposedHeaders: ["Content-Disposition"],
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(helmet());

const strictLimiter = rateLimiter({ windowMs: 15 * 60 * 1000, max: 100 });
// Generous limit for auth routes so legitimate users are not blocked by repeated
// login attempts (e.g. during development/testing all requests come from one IP).
const authLimiter = rateLimiter({ windowMs: 15 * 60 * 1000, max: 1000, message: "Too many login attempts. Try again later." });
const uploadLimiter = rateLimiter({ windowMs: 60 * 60 * 1000, max: 30, message: "Too many upload requests. Try again later." });

app.get("/api/health", async (req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check failed:", error.message);
    res.status(503).json({ status: "unavailable", database: "disconnected" });
  }
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", strictLimiter, usersRoutes);
app.use("/api/incidents", strictLimiter, incidentsRoutes);
app.use("/api/feedback", strictLimiter, feedbackRoutes);
app.use("/api/announcements", strictLimiter, announcementsRoutes);
if (isPostgres) {
  const { default: postgresBackupRoutes } = await import("./routes/postgresBackup.js");
  app.use("/api/backup", uploadLimiter, postgresBackupRoutes);
} else if (process.env.VERCEL || process.env.NETLIFY) {
  app.use("/api/backup", (_req, res) => res.status(503).json({ error: "Database backup and restore are managed by the hosted database provider." }));
} else {
  const { default: backupRoutes } = await import("./routes/backup.js");
  app.use("/api/backup", uploadLimiter, backupRoutes);
}
app.use("/api/weather", strictLimiter, weatherRoutes);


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

if (!process.env.VERCEL && !process.env.NETLIFY) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`✅ Server running at http://localhost:${PORT}`);
  });
}

export default app;
