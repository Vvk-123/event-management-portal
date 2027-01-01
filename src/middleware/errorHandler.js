const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.baseUrl}${req.path}`));
}

/** Errors raised by express.json() for bad request bodies. */
function normalizeError(err) {
  if (err instanceof ApiError) return err;
  if (err.type === 'entity.parse.failed') {
    return new ApiError(400, 'Request body is not valid JSON');
  }
  if (err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large');
  }
  return null;
}

// Express recognises an error handler by its four arguments.
function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  const known = normalizeError(err);
  if (!known) {
    // Unexpected errors are logged in full but never exposed to the client.
    console.error(err);
  }

  const { statusCode, message, code, details } =
    known ?? new ApiError(500, 'Something went wrong');

  return res.status(statusCode).json({
    success: false,
    message,
    ...(code && { code }),
    ...(details && { errors: details }),
  });
}

module.exports = { notFound, errorHandler };
