const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../../src/config/db');

/**
 * Optional integration-test database helper using TEST_MONGO_URI when provided.
 */
async function setupTestDB() {
  const uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    throw new Error('TEST_MONGO_URI is not set for live MongoDB integration tests.');
  }
  await connectDB(uri);
}

async function clearTestDB() {
  const { collections } = mongoose.connection;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

async function teardownTestDB() {
  await disconnectDB();
}

module.exports = {
  setupTestDB,
  clearTestDB,
  teardownTestDB,
};
