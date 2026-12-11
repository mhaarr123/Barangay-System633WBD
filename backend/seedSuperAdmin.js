
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || "", 
  database: process.env.DB_NAME,
});

async function seedSuperAdmin() {
  try {
    const email = process.env.SEED_SUPERADMIN_EMAIL;
    const plainPassword = process.env.SEED_SUPERADMIN_PASSWORD;
    if (!email || !plainPassword || plainPassword.length < 12) {
      throw new Error("Set SEED_SUPERADMIN_EMAIL and a 12+ character SEED_SUPERADMIN_PASSWORD before seeding");
    }
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    await pool.query(
      `INSERT INTO users 
       (first_name, last_name, email, password, role, position) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      ["System", "Admin", email, hashedPassword, "superadmin", "System Super Admin"]
    );

    console.log("✅ Superadmin account seeded successfully!");
    console.log(`Seeded account: ${email}`);
  } catch (err) {
    console.error("❌ Error seeding superadmin:", err.message);
  } finally {
    pool.end();
  }
}

seedSuperAdmin();
