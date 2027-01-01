const { sequelize, User, Category, Event } = require('../src/models');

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

const createCategory = (values = {}) => Category.create({ name: 'Music', ...values });

const createEvent = (values) =>
  Event.create({
    title: 'Concert',
    description: 'Live music',
    publishAt: new Date('2027-01-01T12:30:00Z'),
    timezone: 'Asia/Kolkata',
    ...values,
  });

module.exports = { resetDatabase, createUser, createCategory, createEvent };
