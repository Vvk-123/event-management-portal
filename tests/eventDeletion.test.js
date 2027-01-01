const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const uploads = require('../src/config/uploads');
const { sequelize, Event, EventPhoto } = require('../src/models');
const {
  resetDatabase,
  createUser,
  createCategory,
  createSession,
  createEvent,
  images,
} = require('./helpers');

let tokens;
let event;
let other;

const send = (method, url, token) => {
  const req = request(app)[method](`/api/events/${url}`);
  return token ? req.set('Authorization', `Bearer ${token}`) : req;
};
const publicIds = async () =>
  (await request(app).get('/api/events/public')).body.data.map(({ id }) => id).sort();
const filePath = (name) => path.join(uploads.directory, name);

async function addEventWithPhotos(values, fileNames) {
  const created = await createEvent({
    publishAt: new Date(Date.now() - 60000),
    ...values,
  });
  for (const fileName of fileNames) {
    fs.writeFileSync(filePath(fileName), images.jpeg);
    await EventPhoto.create({
      eventId: created.id,
      fileName,
      originalName: 'photo.jpg',
      mimeType: 'image/jpeg',
      size: images.jpeg.length,
    });
  }
  return created;
}

beforeEach(async () => {
  await resetDatabase();
  const admin = await createUser();
  const creator = await createUser({ username: 'creator', role: 'user' });
  const stranger = await createUser({ username: 'stranger', role: 'user' });
  tokens = {
    admin: await createSession(admin),
    creator: await createSession(creator),
    stranger: await createSession(stranger),
  };
  const values = { createdBy: creator.id, categoryId: (await createCategory()).id };
  event = await addEventWithPhotos(values, ['one.jpg', 'two.jpg']);
  other = await addEventWithPhotos(values, ['other.jpg']);
});
afterAll(async () => {
  fs.rmSync(uploads.directory, { recursive: true, force: true });
  await sequelize.close();
});

describe('temporary delete and restore', () => {
  test.each(['admin', 'creator'])('%s can hide an event, and nothing is lost', async (who) => {
    expect((await send('delete', event.id, tokens[who])).status).toBe(200);
    expect(await publicIds()).toEqual([other.id]);
    expect(await EventPhoto.count({ where: { eventId: event.id } })).toBe(2);
    expect(fs.existsSync(filePath('one.jpg'))).toBe(true);

    expect((await send('post', `${event.id}/restore`, tokens.admin)).status).toBe(200);
    expect(await publicIds()).toEqual([event.id, other.id]);
  });

  test('another user cannot delete it', async () => {
    expect((await send('delete', event.id, tokens.stranger)).status).toBe(403);
    expect(await publicIds()).toHaveLength(2);
  });

  test('deleting twice gives 404, and restoring an active event gives 409', async () => {
    expect((await send('post', `${event.id}/restore`, tokens.admin)).status).toBe(409);
    await send('delete', event.id, tokens.admin);
    expect((await send('delete', event.id, tokens.admin)).status).toBe(404);
  });
});

describe('permanent delete', () => {
  test.each([['an active', false], ['a temporarily deleted', true]])(
    'removes %s event, its photo records and its files',
    async (_label, hideFirst) => {
      if (hideFirst) await event.destroy();
      const res = await send('delete', `${event.id}/permanent`, tokens.admin);

      expect(res.status).toBe(200);
      expect(await Event.findByPk(event.id, { paranoid: false })).toBeNull();
      expect(await EventPhoto.count({ where: { eventId: event.id } })).toBe(0);
      expect(fs.existsSync(filePath('one.jpg'))).toBe(false);
      expect(fs.existsSync(filePath('two.jpg'))).toBe(false);

      // The other event is untouched.
      expect(await publicIds()).toEqual([other.id]);
      expect(fs.existsSync(filePath('other.jpg'))).toBe(true);
    },
  );

  test('still works when a photo file is already missing', async () => {
    fs.rmSync(filePath('one.jpg'));
    expect((await send('delete', `${event.id}/permanent`, tokens.admin)).status).toBe(200);
    expect(fs.existsSync(filePath('two.jpg'))).toBe(false);
  });
});

describe('access and IDs', () => {
  const routes = [
    ['delete', ''],
    ['post', '/restore'],
    ['delete', '/permanent'],
  ];

  test.each(routes)('%s /:id%s needs a login', async (method, suffix) => {
    expect((await send(method, event.id + suffix)).status).toBe(401);
  });

  test.each(routes.slice(1))('%s /:id%s is only for admins', async (method, suffix) => {
    expect((await send(method, event.id + suffix, tokens.creator)).status).toBe(403);
    expect(await Event.count()).toBe(2);
  });

  test.each(routes)('%s /:id%s checks the ID', async (method, suffix) => {
    expect((await send(method, `999${suffix}`, tokens.admin)).status).toBe(404);
    expect((await send(method, `abc${suffix}`, tokens.admin)).status).toBe(400);
  });
});
