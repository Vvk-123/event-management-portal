const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/** Limits failed logins from one IP address. Successful logins are not counted. */
const createLoginLimiter = (limit = env.loginMaxAttempts) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new ApiError(429, 'Too many failed logins. Please try again in 15 minutes.', {
          code: 'TOO_MANY_ATTEMPTS',
        }),
      ),
  });

module.exports = { createLoginLimiter };
