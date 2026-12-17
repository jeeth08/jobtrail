const AppError = require('../utils/AppError');

// A MongoDB ObjectId is 24 hexadecimal characters.
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

/**
 * router.param('id', ...) handler: rejects malformed ids with 400
 * before they reach the database (which would otherwise throw a CastError).
 */
function validateObjectId(req, res, next, id) {
  if (!OBJECT_ID_PATTERN.test(id)) {
    return next(new AppError(400, 'Invalid application id'));
  }
  next();
}

module.exports = validateObjectId;
