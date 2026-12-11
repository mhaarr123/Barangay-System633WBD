import express from "express";
import pool, { isPostgres } from "../db/client.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();


router.post("/report", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const { incidentType, location, details, risk, status } = req.body;

    if (!incidentType || !location || !details) {
      return res.status(400).json({ error: "incidentType, location, and details are required" });
    }

    await pool.query(
      `INSERT INTO incidents (user_id, type, location, details, risk, status) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, incidentType, location, details, risk || "Minor", status || "Open"]
    );

    res.json({ message: "Incident reported successfully!" });
  } catch (err) {
    console.error("Report error:", err);
    res.status(500).json({ error: "Failed to submit incident report" });
  }
});


router.get("/", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    let query;
    let params;

   
    if (role === "resident") {
      query = `
        SELECT 
          i.id,
          i.date_time,
          i.type,
          i.location,
          i.details,
          i.risk,
          i.status,
          CONCAT(u.first_name, ' ', u.last_name) AS complainant,
          u.email,
          u.phone AS contact
        FROM incidents i
        JOIN users u ON i.user_id = u.id
        WHERE i.user_id = ?
        ORDER BY i.date_time DESC
      `;
      params = [userId];
    } 
    
    else {
      query = `
        SELECT 
          i.id,
          i.date_time,
          i.type,
          i.location,
          i.details,
          i.risk,
          i.status,
          CONCAT(u.first_name, ' ', u.last_name) AS complainant,
          u.email,
          u.phone AS contact
        FROM incidents i
        JOIN users u ON i.user_id = u.id
        ORDER BY i.date_time DESC
      `;
      params = [];
    }

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error("Fetch error:", err);
    res.status(500).json({ error: "Failed to fetch incidents" });
  }
});


router.get("/count", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  try {
    const monthName = isPostgres ? "TO_CHAR(date_time, 'Mon')" : "DATE_FORMAT(date_time, '%b')";
    const monthNumber = isPostgres ? "EXTRACT(MONTH FROM date_time)" : "MONTH(date_time)";
    const monthGroup = isPostgres ? `${monthNumber}, ${monthName}` : monthNumber;
    const [monthlyRows] = await pool.query(`
      SELECT 
        ${monthName} AS month,
        ${monthNumber} AS month_num,
        COUNT(*) AS count
      FROM incidents
      GROUP BY ${monthGroup}
      ORDER BY ${monthNumber}
    `);

    const [severityRows] = await pool.query(`
      SELECT 
        ${monthName} AS month,
        ${monthNumber} AS month_num,
        risk,
        COUNT(*) AS count
      FROM incidents
      WHERE risk IN ('High', 'Medium', 'Neutral', 'Minor')
      GROUP BY ${monthGroup}, risk
      ORDER BY ${monthNumber}
    `);

    const [typeRows] = await pool.query(`
      SELECT type, COUNT(*) AS count
      FROM incidents
      GROUP BY type
      ORDER BY count DESC
    `);

    const total = monthlyRows.reduce((sum, r) => sum + +r.count, 0);

    const severityByMonth = {};
    for (const row of severityRows) {
      const label = row.month;
      if (!severityByMonth[label]) {
        severityByMonth[label] = { month: label, High: 0, Medium: 0, Neutral: 0, Minor: 0 };
      }
      const key = row.risk;
      if (severityByMonth[label][key] !== undefined) {
        severityByMonth[label][key] = +row.count;
      }
    }

    res.json({
      total,
      monthly: monthlyRows.map((r) => ({
        month: r.month,
        count: +r.count,
      })),
      severityByMonth: Object.values(severityByMonth),
      typeDistribution: typeRows.map((r) => ({
        type: r.type,
        count: +r.count,
      })),
    });
  } catch (err) {
    console.error("Incident stats error:", err);
    res.status(500).json({ error: "Failed to fetch incident stats" });
  }
});

// Admin updates complaint status
router.put("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const allowedStatuses = ["Open", "In Progress", "Solved"];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status value" });
  }

  try {
    const [result] = await pool.query("UPDATE incidents SET status = ? WHERE id = ?", [status, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Incident not found" });
    }
    res.json({ message: "Incident status updated!" });
  } catch (err) {
    console.error("Update error:", err);
    res.status(500).json({ error: "Failed to update incident" });
  }
});

// Admin deletes complaint
router.delete("/:id", authenticate, authorize("admin", "superadmin"), async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await pool.query("DELETE FROM incidents WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Incident not found" });
    }
    res.json({ message: "Incident deleted successfully!" });
  } catch (err) {
    console.error("Delete error:", err);
    res.status(500).json({ error: "Failed to delete incident" });
  }
});

export default router;
