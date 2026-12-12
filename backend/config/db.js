const dns = require('dns');
const mongoose = require('mongoose');

// Workaround for environments where local DNS refuses SRV lookups
// Local workaround for networks whose DNS refuses SRV lookups. Not used on Vercel.
if (!process.env.VERCEL) {
  try { dns.setServers(['8.8.8.8', '1.1.1.1']); } catch (_) {}
}

const connectDB = async (opts = {}) => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri, opts);
  return mongoose.connection;
};

module.exports = connectDB;
