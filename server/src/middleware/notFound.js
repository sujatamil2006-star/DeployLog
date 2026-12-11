const ApiError = require('../utils/ApiError');

/**
 * Handles requests to undefined API routes.
 */
function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = notFound;
