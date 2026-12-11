import express from "express";
import pool, { isPostgres } from "../db/client.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// Get all announcements (with admin + user info)
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.title, a.content, a.date_posted,
              ad.position AS admin_position,
              u.first_name, u.last_name
       FROM announcements a
       LEFT JOIN admins ad ON a.admin_id = ad.admin_id
       LEFT JOIN users u ON ad.user_id = u.id
       ORDER BY a.date_posted DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch announcements error:", err);
    res.status(500).json({ error: "Failed to fetch announcements" });
  }
});

// Get single announcement by ID
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.title, a.content, a.date_posted,
              ad.position AS admin_position,
              u.first_name, u.last_name
       FROM announcements a
       LEFT JOIN admins ad ON a.admin_id = ad.admin_id
       LEFT JOIN users u ON ad.user_id = u.id
       WHERE a.id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Announcement not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error("Fetch single announcement error:", err);
    res.status(500).json({ error: "Failed to fetch announcement" });
  }
});

// Add new announcement
router.post("/add", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "Title and content are required" });
  }
  try {
    await pool.query(
      `INSERT INTO admins (user_id, position)
       SELECT id, LEFT(position, 100) FROM users WHERE id = ? AND role IN ('admin', 'superadmin')
       ${isPostgres ? "ON CONFLICT (user_id) DO UPDATE SET position = EXCLUDED.position" : "ON DUPLICATE KEY UPDATE position = VALUES(position)"}`,
      [req.user.id]
    );
    const [admins] = await pool.query("SELECT admin_id FROM admins WHERE user_id = ?", [req.user.id]);
    if (admins.length === 0) return res.status(403).json({ error: "Admin account not found" });
    await pool.query(
      "INSERT INTO announcements (title, content, admin_id) VALUES (?, ?, ?)",
      [title, content, admins[0].admin_id]
    );
    res.json({ message: "Announcement added successfully!" });
  } catch (err) {
    console.error("Add announcement error:", err);
    res.status(500).json({ error: "Failed to add announcement" });
  }
});

// Update announcement
router.put("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "Title and content are required" });
  }
  try {
    const [result] = await pool.query(
      "UPDATE announcements SET title = ?, content = ? WHERE id = ?",
      [title, content, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Announcement not found" });
    }
    res.json({ message: "Announcement updated successfully!" });
  } catch (err) {
    console.error("Update announcement error:", err);
    res.status(500).json({ error: "Failed to update announcement" });
  }
});

// Delete announcement
router.delete("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await pool.query("DELETE FROM announcements WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Announcement not found" });
    }
    res.json({ message: "Announcement deleted successfully!" });
  } catch (err) {
    console.error("Delete announcement error:", err);
    res.status(500).json({ error: "Failed to delete announcement" });
  }
});

export default router;
