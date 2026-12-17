require('dotenv').config({ quiet: true }); // loads server/.env into process.env

const app = require('./app');
const connectDB = require('./config/db');

const PORT = Number(process.env.PORT) || 5050;

/**
 * Connects to MongoDB first, then starts listening.
 * If the database is unreachable we exit instead of serving errors.
 */
async function start(mongoUri = process.env.MONGODB_URI) {
  await connectDB(mongoUri);
  return app.listen(PORT, () => {
    console.log(`JobTrail API listening on http://localhost:${PORT}`);
  });
}

// Only auto-start when run directly (`node src/server.js`), not when imported.
if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { start };
