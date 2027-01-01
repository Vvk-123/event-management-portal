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
    timeZone: 'Asia/Kolkata',
    ...values,
  });

/** Small files that begin with the real signature of each image type. */
const images = {
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]),
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]),
  webp: Buffer.from('RIFF\x04\0\0\0WEBP', 'latin1'),
};

module.exports = {
  images,
  resetDatabase,
  createUser,
  createSession,
  createCategory,
  createEvent,
};
