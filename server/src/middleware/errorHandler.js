const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

/**
 * Central error handler. Every error in the app ends up here and is turned
 * into a consistent JSON shape:
 *   { message: string, errors?: { fieldName: message } }
 *
 * Express recognises error middleware by its FOUR parameters, so `next`
 * must stay in the signature even though it's rarely used.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Errors we threw on purpose (404 not found, 400 bad input...)
  if (err instanceof AppError) {
    const body = { message: err.message };
    if (err.errors) body.errors = err.errors;
    return res.status(err.statusCode).json(body);
  }

  // Mongoose schema validation failed (required, maxlength, enum, custom validators, bad casts)
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = {};
    for (const [field, detail] of Object.entries(err.errors)) {
      errors[field] = detail.name === 'CastError' ? `Invalid value for ${field}` : detail.message;
    }
    return res.status(400).json({ message: 'Validation failed', errors });
  }

  // A value couldn't be converted to the schema type outside of document validation
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid value for ${err.path}` });
  }

  // express.json() could not parse the body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON in request body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }

  // Anything else is a bug or an infrastructure problem: log it, hide the details.
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
}

module.exports = errorHandler;
