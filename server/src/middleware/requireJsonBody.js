const AppError = require('../utils/AppError');

/**
 * Ensures the request has a JSON object body.
 * In Express 5, req.body is undefined when no body was parsed
 * (e.g. missing "Content-Type: application/json"), and a JSON array
 * or string would also parse, so we check for a plain object.
 */
function requireJsonBody(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next(new AppError(400, 'Request body must be a JSON object'));
  }
  next();
}

module.exports = requireJsonBody;
