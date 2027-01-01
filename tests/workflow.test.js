const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const uploads = require('../src/config/uploads');
const { sequelize } = require('../src/models');
const { hashPassword } = require('../src/services/authService');
const { resetDatabase, createUser, images } = require('./helpers');

const password = 'Correct-Horse-1';

const login = async () =>
  (await request(app).post('/api/auth/login').send({ username: 'admin', password })).body.data;
const as = (token, method, url) =>
  request(app)[method](`/api${url}`).set('Authorization', `Bearer ${token}`);

/** Runs a request as if it were another time. Only the clock of the server changes. */
async function at(time, send) {
  jest.useFakeTimers({ advanceTimers: true, now: new Date(time) });
  try {
    return await send();
  } finally {
    jest.useRealTimers();
  }
}
const publicEventsAt = async (time) =>
  (await at(time, () => request(app).get('/api/events/public?timeZone=Europe/London'))).body
    .data;

beforeAll(async () => {
  await resetDatabase();
  await createUser({ passwordHash: await hashPassword(password) });
});
afterAll(async () => {
  fs.rmSync(uploads.directory, { recursive: true, force: true });
  await sequelize.close();
});

test('an event goes through its whole life, from scheduling to permanent delete', async () => {
  const { token } = await login();

  // The admin creates a nested category and schedules an event for 6 PM in India.
  const parent = (await as(token, 'post', '/categories').send({ name: 'Entertainment' })).body;
  const child = (
    await as(token, 'post', '/categories').send({ name: 'Music', parentId: parent.data.id })
  ).body;
  const created = await as(token, 'post', '/events')
    .field('title', 'Evening concert')
    .field('description', 'Live music by the river')
    .field('categoryId', child.data.id)
    .field('publishAt', '2027-06-10T18:00')
    .field('timeZone', 'Asia/Kolkata')
    .attach('photos', images.jpeg, 'a.jpg')
    .attach('photos', images.png, 'b.png');
  expect(created.status).toBe(201);
  const { id, photos } = created.body.data;

  // It is 12:30 UTC. One minute before, the public sees nothing.
  expect(await publicEventsAt('2027-06-10T12:29:00Z')).toEqual([]);

  // At that time it is public, and a reader in London sees London time.
  const [event] = await publicEventsAt('2027-06-10T12:30:00Z');
  expect(event.title).toBe('Evening concert');
  expect(event.photos).toHaveLength(2);
  expect(event.localTime.text).toBe('10 Jun 2027, 1:30 PM GMT+1');

  // A temporary delete hides it and a restore brings it back.
  const later = '2027-06-10T15:00:00Z';
  expect((await as(token, 'delete', `/events/${id}`)).status).toBe(200);
  expect(await publicEventsAt(later)).toEqual([]);
  expect((await as(token, 'post', `/events/${id}/restore`)).status).toBe(200);
  expect(await publicEventsAt(later)).toHaveLength(1);

  // A login from another browser ends this one, and the new one can go on.
  const { token: newToken } = await login();
  const refused = await as(token, 'delete', `/events/${id}/permanent`);
  expect(refused.status).toBe(401);
  expect(refused.body.code).toBe('SESSION_REPLACED');

  // A permanent delete removes the event and its files.
  const files = photos.map(({ url }) => path.join(uploads.directory, path.basename(url)));
  expect(files.every(fs.existsSync)).toBe(true);
  expect((await as(newToken, 'delete', `/events/${id}/permanent`)).status).toBe(200);
  expect(await publicEventsAt(later)).toEqual([]);
  expect(files.some(fs.existsSync)).toBe(false);
});
