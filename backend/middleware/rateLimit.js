const buckets = new Map();

function rateLimit({ windowMs = 60_000, max = 30, keyPrefix = 'rl', keyFn = null } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const ip = keyFn ? keyFn(req) : (req.ip || req.connection?.remoteAddress || 'unknown');
    const key = `${keyPrefix}:${ip}`;
    const entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ message: 'Too many requests. Please try again later.' });
    }
    next();
  };
}

// Periodic cleanup to avoid memory growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets.entries()) {
    if (v.resetAt <= now) buckets.delete(k);
  }
}, 5 * 60_000).unref();

module.exports = rateLimit;
