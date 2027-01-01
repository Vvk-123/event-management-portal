const ApiError = require('../utils/ApiError');

/** Checks one part of the request and replaces it with the cleaned values. */
const validate = (part) => (schema) => (req, _res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new ApiError(400, 'Validation failed', { details }));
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
