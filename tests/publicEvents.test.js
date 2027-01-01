const request = require('supertest');
const app = require('../src/app');
const { sequelize, EventPhoto } = require('../src/models');
const { resetDatabase, createUser, createCategory, createEvent } = require('./helpers');

const HOUR = 60 * 60 * 1000;
const fromNow = (ms) => new Date(Date.now() + ms);

let owner;

const list = (query = {}) => request(app).get('/api/events/public').query(query);
const titles = (res) => res.body.data.map(({ title }) => title);
const add = (title, publishAt) => createEvent({ ...owner, title, publishAt });

beforeEach(async () => {
  await resetDatabase();
  owner = { createdBy: (await createUser()).id, categoryId: (await createCategory()).id };
});
afterEach(() => jest.restoreAllMocks());
afterAll(() => sequelize.close());

test('shows only events whose time has passed, newest first', async () => {
  await add('Old', fromNow(-2 * HOUR));
  await add('Recent', fromNow(-HOUR));
  await add('Waiting', fromNow(HOUR));
  const res = await list();
  expect(res.status).toBe(200);
  expect(titles(res)).toEqual(['Recent', 'Old']);
  expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
});

test('an event appears by itself at its publish time', async () => {
  const noon = new Date('2027-06-01T12:00:00Z');
  await add('Noon event', noon);

  const listAt = (time) => {
    jest.useFakeTimers({ advanceTimers: true, now: time });
    return list().then((res) => titles(res)).finally(() => jest.useRealTimers());
  };
  expect(await listAt(new Date('2027-06-01T10:00:00Z'))).toEqual([]);
  expect(await listAt(new Date('2027-06-01T11:59:00Z'))).toEqual([]);
  expect(await listAt(noon)).toEqual(['Noon event']);
});

test('leaves out deleted events', async () => {
  await (await add('Deleted', fromNow(-HOUR))).destroy();
  expect(titles(await list())).toEqual([]);
});

test.each([
  ['Asia/Kolkata', '2026-07-02T18:00:00+05:30', '2 Jul 2026, 6:00 PM GMT+5:30'],
  ['Europe/London', '2026-07-02T13:30:00+01:00', '2 Jul 2026, 1:30 PM GMT+1'],
  ['America/New_York', '2026-07-02T08:30:00-04:00', '2 Jul 2026, 8:30 AM EDT'],
])('shows the time in %s', async (timeZone, dateTime, text) => {
  await add('Summer fair', new Date('2026-07-02T12:30:00Z'));
  const [event] = (await list({ timeZone })).body.data;
  expect(event.publishAt).toBe('2026-07-02T12:30:00.000Z');
  expect(event.localTime).toEqual({ timeZone, dateTime, text });
});

test('returns the category and all photos, without private details', async () => {
  const event = await add('Concert', fromNow(-HOUR));
  await EventPhoto.bulkCreate(
    ['a.jpg', 'b.jpg', 'c.jpg'].map((fileName) => ({
      eventId: event.id,
      fileName,
      originalName: fileName,
      mimeType: 'image/jpeg',
      size: 10,
    })),
  );

  const res = await list();
  const [found] = res.body.data;
  expect(found.category.name).toBe('Music');
  expect(found.photos.map(({ url }) => url)).toEqual([
    '/uploads/a.jpg',
    '/uploads/b.jpg',
    '/uploads/c.jpg',
  ]);
  // Several photos must not count as several events.
  expect(res.body.pagination.total).toBe(1);
  expect(found).not.toHaveProperty('createdBy');
});

test('splits the list into pages', async () => {
  for (let i = 1; i <= 5; i += 1) await add(`Event ${i}`, fromNow(-i * HOUR));
  const res = await list({ page: 2, limit: 2 });
  expect(titles(res)).toEqual(['Event 3', 'Event 4']);
  expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
  expect(titles(await list({ page: 9 }))).toEqual([]);
});

test.each([
  ['timeZone', 'Mars/Base'],
  ['page', '0'],
  ['page', 'abc'],
  ['limit', '51'],
])('rejects %s=%s', async (field, value) => {
  const res = await list({ [field]: value });
  expect(res.status).toBe(400);
  expect(res.body.errors[0].field).toBe(field);
});
