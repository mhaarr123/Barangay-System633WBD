import test from "node:test";
import assert from "node:assert/strict";
import { postgresQuery } from "../db/client.js";

test("Postgres adapter numbers bind parameters without changing quoted question marks", () => {
  assert.deepEqual(
    postgresQuery("SELECT '?' AS label, email FROM users WHERE id = ? AND role = ?", [7, "admin"]),
    { text: "SELECT '?' AS label, email FROM users WHERE id = $1 AND role = $2", values: [7, "admin"] }
  );
});
