const axios = require("axios");

(async () => {
  const email = `testuser${Date.now()}@gmail.com`;
  const payload = {
    firstName: "Test",
    lastName: "User",
    email,
    password: "Password123!",
    role: "resident",
    position: "Barangay Resident",
  };
  try {
    const res = await axios.post("http://localhost:5000/api/auth/register", payload);
    console.log("REGISTER OK:", res.data);
  } catch (e) {
    console.log("REGISTER FAIL:", e.response?.status, e.response?.data || e.message);
  }
})();
