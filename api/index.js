// Vercel serverless entry: the whole Express API runs as one function.
const { app, mongoose } = require('../backend/server');
const connectDB = require('../backend/config/db');

const { sweepExpired } = require('../backend/controllers/examController');

let ready = null;
let lastSweep = 0;

module.exports = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) ready = ready || connectDB({ serverSelectionTimeoutMS: 8000 }).catch((e) => { ready = null; throw e; });
    await ready;
    // No background timers on serverless: auto-submit expired exam attempts at most every 20 s on incoming requests.
    if (Date.now() - lastSweep > 20000) { lastSweep = Date.now(); sweepExpired().catch(() => {}); }
  } catch (e) {
    console.error('DB connect failed:', e.name, e.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database is unavailable. Please try again in a moment.' }));
  }
  return app(req, res);
};
