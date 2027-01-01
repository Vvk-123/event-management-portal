const { randomUUID } = require('crypto');
const bcrypt = require('bcrypt');
const { sequelize, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { createToken, readToken } = require('../utils/token');
const { endSession } = require('../realtime/sessionSocket');
const { sessionReplaced, sessionEnded } = require('../utils/sessionErrors');

const HASH_ROUNDS = 12;

// Compared when the username does not exist, so both cases take the same time
// and nobody can find valid usernames by measuring the response.
const dummyHash = bcrypt.hash(randomUUID(), HASH_ROUNDS);

const hashPassword = (password) => bcrypt.hash(password, HASH_ROUNDS);

const toPublicUser = ({ id, name, username, role, timezone }) => ({
  id,
  name,
  username,
  role,
  timezone,
});

/**
 * Saves a new session ID and returns the one it replaced. The row lock makes two
 * logins at the same moment run one after the other, so the last one always wins.
 */
function replaceSession(userId, sessionId) {
  return sequelize.transaction(async (transaction) => {
    const user = await User.scope('withSecrets').findByPk(userId, {
      attributes: ['id', 'currentSessionId'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const previousSessionId = user.currentSessionId;
    await user.update({ currentSessionId: sessionId }, { transaction });
    return previousSessionId;
  });
}

async function login({ username, password }) {
  const user = await User.scope('withSecrets').findOne({
    where: { username: username.toLowerCase() },
  });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !matches) {
    throw new ApiError(401, 'Incorrect username or password', {
      code: 'INVALID_CREDENTIALS',
    });
  }

  const sessionId = randomUUID();
  const previousSessionId = await replaceSession(user.id, sessionId);
  if (previousSessionId) endSession(previousSessionId, sessionReplaced());

  return { token: createToken(user.id, sessionId), user: toPublicUser(user) };
}

/** Finds the user behind a token and checks that it is still their current login. */
async function authenticateToken(token) {
  const { userId, sessionId } = readToken(token);
  const user = await User.scope('withSecrets').findByPk(userId, {
    attributes: { exclude: ['passwordHash'] },
  });

  if (!user?.currentSessionId) throw sessionEnded();
  if (user.currentSessionId !== sessionId) throw sessionReplaced();

  return { user: toPublicUser(user), sessionId };
}

async function logout(userId, sessionId) {
  // Matching the session ID too means an old request cannot log out a newer login.
  await User.update(
    { currentSessionId: null },
    { where: { id: userId, currentSessionId: sessionId } },
  );
  endSession(sessionId, sessionEnded());
}

module.exports = { login, logout, authenticateToken, hashPassword };
