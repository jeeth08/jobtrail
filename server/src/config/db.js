const mongoose = require('mongoose');

/**
 * Opens the Mongoose connection to MongoDB.
 * Throws if the URI is missing or the database can't be reached,
 * so the server never starts in a half-working state.
 */
async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env and set it.');
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;
