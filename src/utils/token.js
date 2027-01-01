const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('./ApiError');

const ALGORITHM = 'HS256';

function createToken(userId, sessionId) {
  return jwt.sign({ sid: sessionId }, env.jwtSecret, {
    algorithm: ALGORITHM,
    subject: String(userId),
    expiresIn: env.jwtExpiresIn,
  });
}

/** Returns the user and session IDs, or throws a 401 if the token is not valid. */
function readToken(token) {
  try {
    const { sub, sid } = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
    return { userId: Number(sub), sessionId: sid };
  } catch (err) {
    throw err.name === 'TokenExpiredError'
      ? new ApiError(401, 'Your login has expired. Please log in again.', {
          code: 'TOKEN_EXPIRED',
        })
      : new ApiError(401, 'Please log in to continue.', { code: 'UNAUTHENTICATED' });
  }
}

module.exports = { createToken, readToken };
