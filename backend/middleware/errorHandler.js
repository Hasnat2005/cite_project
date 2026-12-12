const errorHandler = (err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);

  if (err.name === 'ValidationError') {
    const msg = Object.values(err.errors).map(e => e.message).join(', ');
    return res.status(400).json({ message: msg || 'Validation error' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate record' });
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired session' });
  }

  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request body' });
  const status = err.statusCode || 500;
  // Never leak internals on 500s: show a friendly message instead.
  const message = status >= 500 ? 'Something went wrong on our side. Please try again in a moment.' : (err.message || 'Request failed');
  res.status(status).json({ message, ...(typeof err.code === 'string' ? { code: err.code } : {}), ...(err.extra || {}) });
};

module.exports = errorHandler;
