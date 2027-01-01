/** Adds the demo users from .env. Safe to run again: existing users are not changed. */
require('dotenv').config({ quiet: true });
const { sequelize, User } = require('../src/models');
const { hashPassword } = require('../src/services/authService');

const users = [
  {
    name: 'Portal Admin',
    username: 'admin',
    role: 'admin',
    timezone: 'Asia/Kolkata',
    password: process.env.SEED_ADMIN_PASSWORD,
  },
  {
    name: 'London User',
    username: 'london.user',
    role: 'user',
    timezone: 'Europe/London',
    password: process.env.SEED_USER_PASSWORD,
  },
];

async function main() {
  if (users.some(({ password }) => !password)) {
    throw new Error('Set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD in .env first');
  }

  for (const { password, username, ...values } of users) {
    const [, created] = await User.findOrCreate({
      where: { username },
      defaults: { ...values, passwordHash: await hashPassword(password) },
    });
    console.log(`${username}: ${created ? 'created' : 'already exists'}`);
  }
}

main()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
