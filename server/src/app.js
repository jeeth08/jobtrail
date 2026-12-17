const express = require('express');
const mongoose = require('mongoose');
const applicationRoutes = require('./routes/applicationRoutes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

/**
 * Builds the Express app WITHOUT starting it or connecting to the database.
 * Keeping this separate from server.js lets the tests import the app and
 * call it with supertest against an in-memory database.
 */
const app = express();

app.disable('x-powered-by'); // don't advertise the framework in response headers
app.use(express.json({ limit: '10kb' })); // parse JSON bodies into req.body

// Quick check that the API is up and whether the database is connected.
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({ status: 'ok', database: dbConnected ? 'connected' : 'disconnected' });
});

app.use('/api/applications', applicationRoutes);

// These two must come last: unmatched routes -> 404, then any error -> JSON response.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
