export function rateLimiter({ windowMs = 15 * 60 * 1000, max = 100, message = "Too many requests" } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const key = `${ip}:${req.method}:${req.baseUrl || ""}:${req.path || ""}`;
    const now = Date.now();

    if (buckets.size > 10000) {
      for (const [bucketKey, record] of buckets) {
        if (record.resetAt <= now) buckets.delete(bucketKey);
      }
    }

    const record = buckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (record.resetAt <= now) {
      record.count = 0;
      record.resetAt = now + windowMs;
    }
    record.count += 1;
    buckets.set(key, record);

    if (record.count > max) {
      res.set("Retry-After", String(Math.ceil((record.resetAt - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

