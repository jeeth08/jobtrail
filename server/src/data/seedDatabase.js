const { Application } = require('../models/Application');
const sampleApplications = require('./sampleApplications');

/**
 * Replaces everything in the applications collection with the sample data.
 * Assumes a Mongoose connection is already open. Returns the number inserted.
 */
async function seedDatabase() {
  await Application.deleteMany({});
  const inserted = await Application.insertMany(sampleApplications);
  return inserted.length;
}

module.exports = seedDatabase;
