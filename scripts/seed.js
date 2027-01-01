/** Adds demo users, categories and events. Safe to run again: existing rows are kept. */
require('dotenv').config({ quiet: true });
const { randomUUID } = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const uploads = require('../src/config/uploads');
const { sequelize, User, Category, Event } = require('../src/models');
const { hashPassword } = require('../src/services/authService');
const eventService = require('../src/services/eventService');
const { deletePhotoFiles } = require('../src/utils/photoFiles');

const PHOTO_DIRECTORY = path.join(__dirname, 'sample-photos');
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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

/** `publishIn` is counted from the moment the seed runs, so every status is shown. */
const events = [
  {
    title: 'Classical dance evening',
    description: 'Three local groups perform on one stage. Entry is free for children.',
    category: 'Dance',
    creator: 'admin',
    publishIn: -3 * DAY,
    photos: ['dance.png', 'concert.png'],
  },
  {
    title: 'Node.js workshop for beginners',
    description: 'Build and test a small REST API in one day. Please bring your own laptop.',
    category: 'Workshops',
    creator: 'london.user',
    publishIn: -5 * HOUR,
    photos: ['workshop.png'],
  },
  {
    title: 'Weekend DJ night',
    description: 'This event was scheduled 5 minutes ahead, to show publishing by time.',
    category: 'DJ Night',
    creator: 'admin',
    publishIn: 5 * MINUTE,
    photos: ['dj-night.png', 'concert.png'],
  },
  {
    title: 'Cloud and data conference',
    description: 'Two days of talks about databases, APIs and running services in the cloud.',
    category: 'Conferences',
    creator: 'london.user',
    publishIn: 7 * DAY,
    photos: ['conference.png', 'workshop.png'],
  },
  {
    title: 'Open air concert (cancelled)',
    description: 'This event was temporarily deleted, to show the Deleted tab and restore.',
    category: 'Live Concert',
    creator: 'admin',
    publishIn: -1 * DAY,
    photos: ['concert.png'],
    deleted: true,
  },
];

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

async function seedCategories(tree, parentId = null, prefix = '') {
  for (const [name, children] of Object.entries(tree)) {
    const [category, created] = await Category.findOrCreate({ where: { name, parentId } });
    report(prefix + name, created);
    await seedCategories(children, category.id, `${prefix}${name} > `);
  }
}

/** Full minutes, as if the time had been entered in the form. */
function minutesFromNow(ms) {
  const date = new Date(Date.now() + ms);
  date.setSeconds(0, 0);
  return date;
}

/** Copies a sample photo to the uploads folder, in the form that Multer returns. */
async function copyPhoto(originalname) {
  const filename = randomUUID() + path.extname(originalname);
  const target = path.join(uploads.directory, filename);
  await fs.copyFile(path.join(PHOTO_DIRECTORY, originalname), target);
  return { filename, originalname, mimetype: 'image/png', size: (await fs.stat(target)).size };
}

async function seedEvents() {
  await fs.mkdir(uploads.directory, { recursive: true });

  for (const { title, description, category, creator, publishIn, photos, deleted } of events) {
    if (await Event.findOne({ where: { title }, paranoid: false })) {
      report(title, false);
      continue;
    }

    const user = await User.findOne({ where: { username: creator } });
    const { id: categoryId } = await Category.findOne({ where: { name: category } });
    const copies = await Promise.all(photos.map(copyPhoto));
    try {
      const event = await eventService.createEvent(
        {
          title,
          description,
          categoryId,
          publishAt: minutesFromNow(publishIn),
          timeZone: user.timeZone,
          photos: copies,
        },
        user,
      );
      if (deleted) await eventService.softDeleteEvent(event.id, user);
    } catch (err) {
      await deletePhotoFiles(copies.map(({ filename }) => filename));
      throw err;
    }
    report(title, true);
  }
}

async function main() {
  if (users.some(({ password }) => !password)) {
    throw new Error('Set SEED_ADMIN_PASSWORD and SEED_USER_PASSWORD in .env first');
  }
  await seedUsers();
  await seedCategories(categories);
  await seedEvents();
}

main()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
