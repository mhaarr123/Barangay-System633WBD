const buckets = new Map();

function cleanupExpired(now) {
  for (const [key, record] of buckets) {
    if (record.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export function rateLimiter({ windowMs = 15 * 60 * 1000, max = 100, message = "Too many requests" } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();

    if (buckets.size > 10000) {
      cleanupExpired(now);
    }

    const record = buckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (record.resetAt <= now) {
      record.count = 0;
      record.resetAt = now + windowMs;
    }
    record.count += 1;
    buckets.set(key, record);

    if (record.count > max) {
      return res.status(429).json({ error: message });
    }
    next();
  };
}

