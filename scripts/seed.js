/** Adds demo users and categories. Safe to run again: existing rows are not changed. */
require('dotenv').config({ quiet: true });
const { sequelize, User, Category } = require('../src/models');
const { hashPassword } = require('../src/services/authService');

const users = [
  {
    name: 'Portal Admin',
    username: 'admin',
    role: 'admin',
    timeZone: 'Asia/Kolkata',
    password: process.env.SEED_ADMIN_PASSWORD,
  },
  {
    name: 'London User',
    username: 'london.user',
    role: 'user',
    timeZone: 'Europe/London',
    password: process.env.SEED_USER_PASSWORD,
  },
];

const categories = {
  Entertainment: { Music: { 'Live Concert': {}, 'DJ Night': {} }, Dance: {} },
  Technology: { Workshops: {}, Conferences: {} },
};

const report = (label, created) =>
  console.log(`${label}: ${created ? 'created' : 'already exists'}`);

async function seedUsers() {
  for (const { password, username, ...values } of users) {
    const [, created] = await User.findOrCreate({
      where: { username },
      defaults: { ...values, passwordHash: await hashPassword(password) },
    });
    report(username, created);
  }
}

async function seedCategories(tree, parentId = null, path = '') {
  for (const [name, children] of Object.entries(tree)) {
    const [category, created] = await Category.findOrCreate({ where: { name, parentId } });
    report(path + name, created);
    await seedCategories(children, category.id, `${path}${name} > `);
  }
}

async function main() {
  if (users.some(({ password }) => !password)) {
    throw new Error('Set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD in .env first');
  }
  await seedUsers();
  await seedCategories(categories);
}

main()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
