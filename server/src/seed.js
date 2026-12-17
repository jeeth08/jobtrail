/**
 * `npm run seed` - fills the database in MONGODB_URI with sample data.
 * WARNING: deletes all existing applications in that database first.
 */
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const seedDatabase = require('./data/seedDatabase');

async function main() {
  await connectDB(process.env.MONGODB_URI);
  const count = await seedDatabase();
  console.log(`Seeded ${count} sample applications.`);
}

main()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
