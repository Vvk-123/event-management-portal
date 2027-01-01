const ApiError = require('./ApiError');

/** The same messages are used by the API and by the live Socket.io notice. */
const sessionReplaced = () =>
  new ApiError(
    401,
    'You were logged out because your account was used to log in from another browser.',
    { code: 'SESSION_REPLACED' },
  );

const sessionEnded = () =>
  new ApiError(401, 'You are logged out. Please log in again.', {
    code: 'SESSION_ENDED',
  });

module.exports = { sessionReplaced, sessionEnded };
