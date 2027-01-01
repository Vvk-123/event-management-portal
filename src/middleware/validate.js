const ApiError = require('../utils/ApiError');

/** Checks req.body against a schema and replaces it with the cleaned values. */
const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new ApiError(400, 'Validation failed', { details }));
  }
  req.body = result.data;
  return next();
};

module.exports = { validateBody };
