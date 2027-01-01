const ApiError = require('../utils/ApiError');
const authService = require('../services/authService');

/** Needs the header "Authorization: Bearer <token>". Sets req.user and req.sessionId. */
async function authenticate(req, _res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme.toLowerCase() !== 'bearer' || !token) {
    throw new ApiError(401, 'Please log in to continue.', { code: 'UNAUTHENTICATED' });
  }

  const { user, sessionId } = await authService.authenticateToken(token);
  req.user = user;
  req.sessionId = sessionId;
  next();
}

/** Use after authenticate. Allows only the given roles. */
const authorize = (...roles) => (req, _res, next) =>
  next(
    roles.includes(req.user.role)
      ? undefined
      : new ApiError(403, 'You do not have permission to do this', { code: 'FORBIDDEN' }),
  );

module.exports = { authenticate, authorize };
