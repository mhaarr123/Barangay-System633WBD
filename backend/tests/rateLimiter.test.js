import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { rateLimiter } from "../middleware/rateLimiter.js";

function request(limiter, baseUrl, path = "/") {
  let nextCalled = false;
  const response = {
    headers: {},
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  limiter({ ip: "127.0.0.1", method: "GET", baseUrl, path }, response, () => {
    nextCalled = true;
  });
  return { nextCalled, response };
}

test("rate limits each data route independently", () => {
  const limiter = rateLimiter({ max: 1 });
  assert.equal(request(limiter, "/api/weather").nextCalled, true);
  const blocked = request(limiter, "/api/weather");
  assert.equal(blocked.nextCalled, false);
  assert.equal(blocked.response.statusCode, 429);
  assert.ok(Number(blocked.response.headers["Retry-After"]) > 0);
  assert.equal(request(limiter, "/api/announcements").nextCalled, true);
  assert.equal(request(limiter, "/api/incidents", "/count").nextCalled, true);
});

test("different limiter policies do not share counters", () => {
  const strict = rateLimiter({ max: 1 });
  const auth = rateLimiter({ max: 1 });
  assert.equal(request(strict, "/api/users").nextCalled, true);
  assert.equal(request(strict, "/api/users").response.statusCode, 429);
  assert.equal(request(auth, "/api/auth").nextCalled, true);
});

test("mounted Express routes keep separate live counters", async (t) => {
  const app = express();
  const limiter = rateLimiter({ max: 1 });
  app.use("/api/weather", limiter, (_req, res) => res.sendStatus(200));
  app.use("/api/announcements", limiter, (_req, res) => res.sendStatus(200));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(`${base}/api/weather`)).status, 200);
  assert.equal((await fetch(`${base}/api/weather`)).status, 429);
  assert.equal((await fetch(`${base}/api/announcements`)).status, 200);
});
