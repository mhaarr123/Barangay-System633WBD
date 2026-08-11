const axios = require("axios");

const BASE = "http://localhost:5000/api";

(async () => {
  // 1. Login as superadmin
  try {
    const login = await axios.post(`${BASE}/auth/login`, {
      email: "superadmin@barangay.com",
      password: "SuperAdminPassword123!",
    });
    console.log("LOGIN OK, role:", login.data.user.role);
    const token = login.data.token;

    // 2. Add a user via /users/add
    const newEmail = `addeduser${Date.now()}@gmail.com`;
    const add = await axios.post(
      `${BASE}/users/add`,
      {
        firstName: "Added",
        lastName: "User",
        email: newEmail,
        password: "Password123!",
        role: "resident",
        position: "Barangay Resident",
      },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log("ADD USER OK:", add.data);

    // 3. Verify count
    const count = await axios.get(`${BASE}/users/count`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("USER COUNT:", count.data);
  } catch (e) {
    console.log("FAIL:", e.response?.status, e.response?.data || e.message);
  }
})();
