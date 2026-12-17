const AppError = require('../utils/AppError');

// Catches any request that didn't match a route and turns it into a JSON 404.
function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = notFound;
