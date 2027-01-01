const { ConnectionError } = require('sequelize');
const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.baseUrl}${req.path}`));
}

/** Clear messages for errors raised by express.json(). */
const bodyErrors = {
  'entity.parse.failed': 'Request body is not valid JSON',
  'entity.too.large': 'Request body is too large',
};

/** Turns any error into one whose message is safe to show to the client. */
function toApiError(err) {
  if (err instanceof ApiError) return err;
  if (err instanceof ConnectionError) {
    return new ApiError(503, 'The service is not available now. Please try again soon.', {
      code: 'SERVICE_UNAVAILABLE',
    });
  }
  // Express marks its own errors about a bad request as safe to expose.
  if (err.expose && err.status >= 400 && err.status < 500) {
    return new ApiError(err.status, bodyErrors[err.type] ?? err.message);
  }
  return new ApiError(500, 'Something went wrong');
}

// Express recognises an error handler by its four arguments.
function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  const { statusCode, message, code, details } = toApiError(err);
  // Server problems are logged in full but never exposed to the client.
  if (statusCode >= 500) console.error(err);

  return res.status(statusCode).json({
    success: false,
    message,
    ...(code && { code }),
    ...(details && { errors: details }),
  });
}

module.exports = { notFound, errorHandler };
