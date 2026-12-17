/**
 * An error we throw on purpose, carrying the HTTP status to send.
 * The error handler turns it into a JSON response.
 * Example: throw new AppError(404, 'Application not found')
 */
class AppError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors; // optional { field: message } map
  }
}

module.exports = AppError;
