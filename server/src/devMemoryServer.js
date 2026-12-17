/**
 * `npm run dev:memory` - runs the API against a throwaway in-memory MongoDB,
 * pre-filled with sample data. Useful for trying the app without installing
 * MongoDB or creating an Atlas cluster. All data is lost when it stops.
 *
 * mongodb-memory-server downloads a real MongoDB binary on first run (cached afterwards).
 */
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { start } = require('./server');
const seedDatabase = require('./data/seedDatabase');

async function main() {
  const mongod = await MongoMemoryServer.create();
  await start(mongod.getUri('jobtrail'));

  const count = await seedDatabase();
  console.log(`In-memory database seeded with ${count} sample applications (resets on restart).`);

  const shutdown = async () => {
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start in-memory dev server:', err.message);
  process.exit(1);
});
