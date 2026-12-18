import test, { after, before, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";

// Keep dotenv from selecting a real PostgreSQL database instead of the mocked MySQL pool.
process.env.DATABASE_URL = "";
process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";

const queries = [];
let targetRole = "resident";
let resetCodeAvailable = true;
const connection = {
  async beginTransaction() {},
  async query(sql, params = []) {
    queries.push({ sql, params });
    if (sql.includes("SELECT 1 FROM password_resets")) {
      return [resetCodeAvailable ? [{ "1": 1 }] : []];
    }
    if (sql.includes("DELETE FROM password_resets")) resetCodeAvailable = false;
    return [{ affectedRows: 1 }];
  },
  async commit() {},
  async rollback() {},
  release() {},
};
const pool = {
  async query(sql, params = []) {
    queries.push({ sql, params });
    if (sql.includes("SELECT id FROM users WHERE email")) return [[]];
    if (sql.includes("SELECT role FROM users WHERE id")) return [[{ role: targetRole }]];
    if (sql.includes("SELECT 1 FROM password_resets")) return [[]];
    return [{ affectedRows: 1 }];
  },
  async getConnection() { return connection; },
};

let server;
let baseUrl;

before(async () => {
  mock.method(mysql, "createPool", () => pool);
  const [{ default: authRoutes }, { default: usersRoutes }] = await Promise.all([
    import("../routes/auth.js"),
    import("../routes/users.js"),
  ]);
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  app.use("/api/users", usersRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  mock.restoreAll();
});

function token(role, id = 7) {
  return jwt.sign({ id, role }, process.env.JWT_SECRET);
}

async function request(path, body, role) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(role ? { Authorization: `Bearer ${token(role)}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return response;
}

test("public registration rejects privileged roles before database access", async () => {
  queries.length = 0;
  for (const role of ["admin", "superadmin"]) {
    const response = await request("/api/auth/register", {
      firstName: "Test", lastName: "User", email: "test@gmail.com", password: "password123", role,
    });
    assert.equal(response.status, 403);
  }
  assert.equal(queries.length, 0);
});

test("public resident registration still succeeds", async () => {
  queries.length = 0;
  const response = await request("/api/auth/register", {
    firstName: "Test", lastName: "Resident", email: "resident@gmail.com",
    password: "resident-password", role: "resident",
  });
  assert.equal(response.status, 200);
  const insert = queries.find(({ sql }) => sql.includes("INSERT INTO users"));
  assert.ok(insert);
  assert.equal(insert.params[4], "resident");
});

test("forced password change requires a token and updates only its owner", async () => {
  queries.length = 0;
  const denied = await request("/api/auth/forced-change-password", { newPassword: "new-password" });
  assert.equal(denied.status, 401);
  const allowed = await request("/api/auth/forced-change-password", {
    email: "someone-else@gmail.com", newPassword: "new-password",
  }, "admin");
  assert.equal(allowed.status, 200);
  const update = queries.find(({ sql }) => sql.includes("SET password = ?, must_change_password = 0"));
  assert.ok(update);
  assert.equal(update.params[1], 7);
  assert.match(update.sql, /WHERE id = \? AND must_change_password = 1/);
});

test("unauthenticated password-change bypass route is absent", async () => {
  const response = await request("/api/auth/clear-must-change-password", { email: "test@gmail.com" });
  assert.equal(response.status, 404);
});

test("reset codes expire and are consumed after a successful password change", async () => {
  queries.length = 0;
  resetCodeAvailable = true;
  const body = { email: "test@gmail.com", resetCode: "12345678", newPassword: "new-password" };
  const first = await request("/api/auth/reset-password", body);
  assert.equal(first.status, 200);
  assert.ok(queries.some(({ sql, params }) => sql.includes("created_at >= ?") && params[2] instanceof Date));
  assert.ok(queries.some(({ sql }) => sql.includes("DELETE FROM password_resets")));
  const replay = await request("/api/auth/reset-password", body);
  assert.equal(replay.status, 400);
});

test("only superadmins can create privileged users; new users must change passwords", async () => {
  queries.length = 0;
  const body = {
    firstName: "New", lastName: "Admin", email: "new.admin@gmail.com",
    password: "temporary-password", role: "admin",
  };
  const denied = await request("/api/users/add", body, "admin");
  assert.equal(denied.status, 403);
  assert.equal(queries.length, 0);
  const allowed = await request("/api/users/add", body, "superadmin");
  assert.equal(allowed.status, 200);
  const insert = queries.find(({ sql }) => sql.includes("INSERT INTO users"));
  assert.ok(insert);
  assert.equal(insert.params[4], "admin");
  assert.equal(insert.params[5], 1);
  assert.deepEqual(insert.params.slice(6, 13), Array(7).fill(null));
});

test("admins cannot delete superadmins or promote residents", async () => {
  targetRole = "superadmin";
  const deniedDelete = await fetch(`${baseUrl}/api/users/9`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token("admin")}` },
  });
  assert.equal(deniedDelete.status, 403);
  targetRole = "resident";
  const deniedUpdate = await fetch(`${baseUrl}/api/users/9`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token("admin")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: "resident@gmail.com", role: "admin" }),
  });
  assert.equal(deniedUpdate.status, 403);
});
