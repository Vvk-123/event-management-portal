const request = require('supertest');
const app = require('../src/app');
const { sequelize, EventPhoto, User } = require('../src/models');
const {
  resetDatabase,
  createUser,
  createCategory,
  createSession,
  createEvent,
} = require('./helpers');

const HOUR = 60 * 60 * 1000;
let token;
let member;

const list = (query = {}, auth = token) =>
  request(app).get('/api/events').query(query).set('Authorization', `Bearer ${auth}`);
const titles = (res) => res.body.data.map(({ title }) => title);

beforeEach(async () => {
  await resetDatabase();
  token = await createSession(await createUser());
  member = await createUser({ name: 'Asha', username: 'asha', role: 'user' });
  const categoryId = (await createCategory()).id;
  const add = (title, hours) =>
    createEvent({
      title,
      categoryId,
      createdBy: member.id,
      publishAt: new Date(Date.now() + hours * HOUR),
    });

  await add('Published 1', -1);
  await add('Published 2', -2);
  await add('Waiting', 1);
  await (await add('Deleted published', -3)).destroy();
  await (await add('Deleted waiting', 3)).destroy();
});
afterAll(() => sequelize.close());

test.each([
  ['all', ['Deleted waiting', 'Waiting', 'Published 1', 'Published 2', 'Deleted published']],
  ['published', ['Published 1', 'Published 2']],
  ['waiting', ['Waiting']],
  ['deleted', ['Deleted waiting', 'Deleted published']],
])('filters by status: %s', async (status, expected) => {
  const res = await list({ status });
  expect(res.status).toBe(200);
  expect(titles(res)).toEqual(expected);
  expect(res.body.counts).toEqual({ all: 5, published: 2, waiting: 1, deleted: 2 });
  expect(res.body.pagination.total).toBe(expected.length);
});

test('uses the timezone of the admin unless another one is requested', async () => {
  const admin = await User.findOne({ where: { username: 'admin' } });
  await admin.update({ timeZone: 'Asia/Tokyo' });
  const timeZones = (res) => new Set(res.body.data.map(({ localTime }) => localTime.timeZone));

  expect(timeZones(await list())).toEqual(new Set(['Asia/Tokyo']));
  expect(timeZones(await list({ timeZone: 'Europe/London' }))).toEqual(
    new Set(['Europe/London']),
  );
});

test('labels each event with its status', async () => {
  const labels = Object.fromEntries(
    (await list()).body.data.map(({ title, status }) => [title, status]),
  );
  expect(labels).toEqual({
    'Published 1': 'published',
    'Published 2': 'published',
    Waiting: 'waiting',
    'Deleted published': 'deleted',
    'Deleted waiting': 'deleted',
  });
});

test('includes the creator and photo details, but no secrets', async () => {
  const [{ id }] = (await list({ status: 'waiting' })).body.data;
  await EventPhoto.create({
    eventId: id,
    fileName: 'a.jpg',
    originalName: 'stage.jpg',
    mimeType: 'image/jpeg',
    size: 2048,
  });
  const [event] = (await list({ status: 'waiting', timeZone: 'Europe/London' })).body.data;
  expect(event.creator).toEqual({ id: member.id, name: 'Asha', username: 'asha' });
  expect(event.localTime.timeZone).toBe('Europe/London');
  expect(event.photos[0]).toMatchObject({
    url: '/uploads/a.jpg',
    originalName: 'stage.jpg',
    mimeType: 'image/jpeg',
    size: 2048,
  });
});

test('splits the list into pages', async () => {
  const res = await list({ page: 2, limit: 2 });
  expect(titles(res)).toEqual(['Published 1', 'Published 2']);
  expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
});

test('rejects an unknown status and anyone who is not an admin', async () => {
  expect((await list({ status: 'draft' })).status).toBe(400);
  expect((await list({}, await createSession(member))).status).toBe(403);
  expect((await request(app).get('/api/events')).status).toBe(401);
});
