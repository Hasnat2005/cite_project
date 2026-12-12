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

  const status = err.statusCode || 500;
  res.status(status).json({ message: err.message || 'Internal server error' });
};

module.exports = errorHandler;
