import dotenv from "dotenv";
dotenv.config();
import express from "express";
import pool from "../db/client.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import crypto from "crypto";
import { auditLog } from "../middleware/audit.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// ---------------- REGISTER ----------------
router.post("/register", async (req, res) => {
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
  } = req.body;

const normalizedEmail = String(email || "").trim().toLowerCase();

  try {
    if (!firstName || !lastName || !normalizedEmail || !password || !role) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    if (role !== "resident") {
      return res.status(403).json({ error: "Public registration is for residents only" });
    }

    const [existing] = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

const hashedPassword = await bcrypt.hash(password, 10);

    const mustChangePassword = 0;
    const defaultPosition = "Barangay Resident";

    await pool.query(
      `INSERT INTO users 
        (first_name, last_name, email, password, role, must_change_password, address, gender, birthdate, civil_status, religion, age, phone, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        firstName,
        lastName,
        normalizedEmail,
        hashedPassword,
        role,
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

    auditLog("register", req, { email: normalizedEmail, role });
    res.json({ message: "Registration successful!" });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Registration failed" });
  }
});

// ---------------- LOGIN ----------------
router.post("/login", async (req, res) => {
  const loginEmail = String(req.body.email || "").trim().toLowerCase();
  const { password } = req.body;

  try {
    if (!loginEmail || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [loginEmail]);

    if (rows.length === 0) {
      auditLog("login_failed", req, { email: loginEmail, reason: "user_not_found" });
      return res.status(404).json({ error: "User not found" });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      auditLog("login_failed", req, { email: loginEmail, reason: "invalid_password" });
      return res.status(401).json({ error: "Invalid password" });
    }

    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    auditLog("login_success", req, { email: loginEmail, role: user.role });

    res.json({
      message: "Login successful!",
      token,
      role: user.role,
      mustChangePassword: user.must_change_password === 1,
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

// ---------------- PROFILE ----------------
router.get("/profile", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "No token provided" });

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const [rows] = await pool.query(
      `SELECT id, first_name, last_name, email, age, phone, position 
       FROM users WHERE id = ?`,
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = rows[0];
    res.json({
      name: `${user.first_name} ${user.last_name}`,
      email: user.email,
      age: user.age,
      phone: user.phone,
      position: user.position,
    });
  } catch (err) {
    console.error("Profile fetch error:", err);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

// ---------------- SEND RESET CODE ----------------
router.post("/send-reset-code", async (req, res) => {
  const { email } = req.body;
  const resetCode = crypto.randomBytes(4).toString("hex");

  try {
    if (!email) return res.status(400).json({ error: "Email required" });
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(503).json({ error: "Email service is not configured" });
    }

    await pool.query(
      `INSERT INTO password_resets (email, reset_code, created_at) VALUES (?, ?, NOW())`,
      [email, resetCode]
    );

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Barangay 633" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Password Reset Code",
      text: `Your reset code is: ${resetCode}`,
    });

    res.json({ message: "Reset code sent to email" });
  } catch (err) {
    console.error("Reset code error:", err);
    res.status(500).json({ error: "Error sending reset code" });
  }
});

// ---------------- VERIFY RESET CODE ----------------
router.post("/verify-reset-code", async (req, res) => {
  const { email, resetCode } = req.body;
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);

  try {
    const [rows] = await pool.query(
      `SELECT * FROM password_resets WHERE email = ? AND reset_code = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1`,
      [email, resetCode, cutoff]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired reset code" });
    }

    res.json({ message: "Reset code verified" });
  } catch (err) {
    console.error("Verify code error:", err);
    res.status(500).json({ error: "Verification failed" });
  }
});

// ---------------- RESET PASSWORD (requires resetCode) ----------------
router.post("/reset-password", async (req, res) => {
  const { email, resetCode, newPassword } = req.body;
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);

  try {
    if (!email || !resetCode || !newPassword) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT 1 FROM password_resets WHERE email = ? AND reset_code = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
        [email, resetCode, cutoff]
      );

      if (rows.length === 0) {
        await connection.rollback();
        return res.status(400).json({ error: "Invalid or expired reset code" });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const [result] = await connection.query(
        `UPDATE users SET password = ?, must_change_password = 0 WHERE email = ?`,
        [hashedPassword, email]
      );
      if (result.affectedRows === 0) {
        await connection.rollback();
        return res.status(404).json({ error: "User not found" });
      }
      await connection.query(`DELETE FROM password_resets WHERE email = ?`, [email]);
      await connection.commit();
      res.json({ message: "Password reset successful!" });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Password reset failed" });
  }
});

// ---------------- FORCED PASSWORD CHANGE (NO reset code) ----------------
// Used for newly created admins.
router.post("/forced-change-password", authenticate, async (req, res) => {
  const { newPassword } = req.body;

  try {
    if (!newPassword) {
      return res.status(400).json({ error: "New password is required" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const [result] = await pool.query(
      `UPDATE users 
       SET password = ?, must_change_password = 0
       WHERE id = ? AND must_change_password = 1`,
      [hashedPassword, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(409).json({ error: "Password change is not required for this account" });
    }

    auditLog("forced_password_changed", req);
    res.json({ message: "Forced password change successful!" });
  } catch (err) {
    console.error("Forced change password error:", err);
    res.status(500).json({ error: "Failed to force change password" });
  }
});



export default router;
