const dns = require('dns');
const mongoose = require('mongoose');
const env = require('./env');

/**
 * On Windows environments where Node's c-ares DNS defaults to loopback (127.0.0.1),
 * mongodb+srv:// SRV lookups fail with ECONNREFUSED unless public resolvers are configured.
 */
function ensureSrvDnsResolvers(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;
  const currentServers = dns.getServers();
  if (
    currentServers.length === 0 ||
    currentServers.every((ip) => ip === '127.0.0.1' || ip === '::1')
  ) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

/**
 * Connects to MongoDB using Mongoose with clean failure handling.
 */
async function connectDB(uri = env.mongoUri) {
  if (!uri) {
    throw new Error('MONGO_URI is not configured in environment variables.');
  }

  ensureSrvDnsResolvers(uri);
  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    if (env.nodeEnv !== 'test') {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    }

    return conn;
  } catch (error) {
    throw new Error(`MongoDB connection failed: ${error.message}`);
  }
}

/**
 * Gracefully closes the active Mongoose connection.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};
