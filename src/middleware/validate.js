const ApiError = require('../utils/ApiError');

/** One message per field: the first, which is the most basic problem. */
function toDetails({ issues }) {
  const messages = new Map();
  for (const { path, message } of issues) {
    const field = path.join('.') || 'request';
    if (!messages.has(field)) messages.set(field, message);
  }
  return [...messages].map(([field, message]) => ({ field, message }));
}

/** Checks one part of the request and replaces it with the cleaned values. */
const validate = (part) => (schema) => (req, _res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    return next(
      new ApiError(400, 'Validation failed', { details: toDetails(result.error) }),
    );
  }
  // req.query has no setter in Express 5, so a normal assignment would be ignored.
  Object.defineProperty(req, part, {
    value: result.data,
    writable: true,
    configurable: true,
    enumerable: true,
  });
  return next();
};

module.exports = {
  validateBody: validate('body'),
  validateQuery: validate('query'),
  validateParams: validate('params'),
};
