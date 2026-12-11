import express from "express";
import pool from "../db/client.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { authenticate, authorize } from "../middleware/auth.js";
import { auditLog } from "../middleware/audit.js";

const router = express.Router();

const VALID_ROLES = ["superadmin", "admin", "resident"];
const normalizeRole = (role) => String(role || "").trim().toLowerCase();

// Add User (supports superadmin, admin, resident)
router.post("/add", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    password,
    role,
    address,
    gender,
    birthdate,
    civilStatus,
    religion,
    age,
    phone,
    position,
  } = req.body;

  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedRole = normalizeRole(role);

  if (!firstName || !lastName || !normalizedEmail || !password || !normalizedRole) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  if (String(password).length < 12) {
    return res.status(400).json({ error: "Temporary password must be at least 12 characters" });
  }

  if (!VALID_ROLES.includes(normalizedRole)) {
    return res.status(400).json({ error: "Invalid role value" });
  }

  if (normalizedRole !== "resident" && req.user.role !== "superadmin") {
    return res.status(403).json({ error: "Only superadmins can create privileged accounts" });
  }

  if (!normalizedEmail.endsWith("@gmail.com")) {
    return res.status(400).json({ error: "Email must be a Gmail address." });
  }

try {
    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const defaultPosition = position || "Barangay Resident";
    const mustChangePassword = 1;

    await pool.query(
      `INSERT INTO users 
        (first_name, last_name, email, password, role, must_change_password, address, gender, birthdate, civil_status, religion, age, phone, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        firstName,
        lastName,
        normalizedEmail,
        hashedPassword,
        normalizedRole,
        mustChangePassword,
        address ?? null,
        gender ?? null,
        birthdate ?? null,
        civilStatus ?? null,
        religion ?? null,
        age ?? null,
        phone ?? null,
        defaultPosition,
      ]
    );

    auditLog("user_added", req, { email: normalizedEmail, role: normalizedRole });
    res.json({ message: "User added successfully!" });
  } catch (err) {
    console.error("Add user error:", err);
    res.status(500).json({ error: "Failed to add user" });
  }
});

// ✅ Login route (returns role for redirect)
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid password" });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({
      message: "Login successful!",
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to login" });
  }
});

// ✅ Get logged-in user info
router.get("/me", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const userId = decoded.id;
    const [rows] = await pool.query(
      "SELECT id, first_name, last_name, email, phone FROM users WHERE id = ?",
      [userId]
    );

    if (!rows.length) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = rows[0];
    res.json({
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
      contact: user.phone,
    });
  } catch (err) {
    console.error("Fetch user info error:", err);
    res.status(500).json({ error: "Failed to fetch user info" });
  }
});

// Get all users
router.get("/", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, first_name, last_name, email, role, address, gender, birthdate, civil_status, religion, age, phone, position
      FROM users
    `);
    res.json(rows);
  } catch (err) {
    console.error("Fetch users error:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// Get total users count (with breakdown by role and gender)
router.get("/count", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        COUNT(*) AS total,
        SUM(CASE WHEN role = 'superadmin' THEN 1 ELSE 0 END) AS superadmins,
        SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins,
        SUM(CASE WHEN role = 'resident' THEN 1 ELSE 0 END) AS residents,
        SUM(CASE WHEN gender = 'Male' THEN 1 ELSE 0 END) AS male,
        SUM(CASE WHEN gender = 'Female' THEN 1 ELSE 0 END) AS female
      FROM users
    `);
    res.json(rows[0]);
  } catch (err) {
    console.error("User count error:", err);
    res.status(500).json({ error: "Failed to fetch user count" });
  }
});

// Update user by ID
router.put("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  const {
    firstName,
    lastName,
    email,
    role,
    address,
    gender,
    civilStatus,
    religion,
    age,
    phone,
    position,
  } = req.body;

  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedRole = normalizeRole(role);

  if (!normalizedEmail || !normalizedEmail.endsWith("@gmail.com")) {
    return res.status(400).json({ error: "Email must be a Gmail address." });
  }

  if (normalizedRole && !VALID_ROLES.includes(normalizedRole)) {
    return res.status(400).json({ error: "Invalid role value" });
  }

  try {
    const [targets] = await pool.query("SELECT role FROM users WHERE id = ?", [id]);
    if (targets.length === 0) return res.status(404).json({ error: "User not found" });
    if (targets[0].role === "superadmin" || (req.user.role !== "superadmin" && (targets[0].role !== "resident" || normalizedRole !== "resident"))) {
      return res.status(403).json({ error: "Access denied for this role change" });
    }

    const [result] = await pool.query(
      `UPDATE users 
       SET first_name = ?, last_name = ?, email = ?, role = ?, address = ?, gender = ?, civil_status = ?, religion = ?, age = ?, phone = ?, position = ?
       WHERE id = ?`,
      [
        firstName,
        lastName,
        normalizedEmail,
        normalizedRole,
        address,
        gender,
        civilStatus,
        religion,
        age,
        phone,
        position,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    auditLog("user_updated", req, { id, email: normalizedEmail, role: normalizedRole });
    res.json({ message: "User updated successfully!" });
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({ error: "Failed to update user" });
  }
});

// Delete user by ID
router.delete("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  try {
    const [targets] = await pool.query("SELECT role FROM users WHERE id = ?", [id]);
    if (targets.length === 0) return res.status(404).json({ error: "User not found" });
    if (targets[0].role === "superadmin" || (req.user.role !== "superadmin" && targets[0].role !== "resident")) {
      return res.status(403).json({ error: "Access denied for this account" });
    }

    const [result] = await pool.query("DELETE FROM users WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    auditLog("user_deleted", req, { id });
    res.json({ message: "User deleted successfully!" });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

export default router;
