const { randomUUID } = require('crypto');
const { sequelize, User, Category, Event } = require('../src/models');
const { createToken } = require('../src/utils/token');

async function resetDatabase() {
  await sequelize.query(
    'TRUNCATE users, categories, events, event_photos RESTART IDENTITY CASCADE',
  );
}

const createUser = (values = {}) =>
  User.create({
    name: 'Test Admin',
    username: 'admin',
    passwordHash: 'hash',
    role: 'admin',
    ...values,
  });

/** Logs a user in without the slow password check and returns the token. */
async function createSession(user) {
  const currentSessionId = randomUUID();
  await user.update({ currentSessionId });
  return createToken(user.id, currentSessionId);
}

const createCategory = (values = {}) => Category.create({ name: 'Music', ...values });

const createEvent = (values) =>
  Event.create({
    title: 'Concert',
    description: 'Live music',
    publishAt: new Date('2027-01-01T12:30:00Z'),
    timezone: 'Asia/Kolkata',
    ...values,
  });

module.exports = {
  resetDatabase,
  createUser,
  createSession,
  createCategory,
  createEvent,
};
