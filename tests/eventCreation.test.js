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
  images,
} = require('./helpers');

let token;
let fields;

const savedFiles = () => fs.readdirSync(uploads.directory);

function create({ values = {}, photos = [[images.jpeg, 'a.jpg']], auth = token } = {}) {
  const req = request(app).post('/api/events');
  if (auth) req.set('Authorization', `Bearer ${auth}`);
  for (const [name, value] of Object.entries({ ...fields, ...values })) {
    if (value !== undefined) req.field(name, value);
  }
  photos.forEach(([content, file, field = 'photos']) => req.attach(field, content, file));
  return req;
}

async function expectNothingSaved() {
  expect(savedFiles()).toEqual([]);
  expect(await Event.count()).toBe(0);
  expect(await EventPhoto.count()).toBe(0);
}

beforeEach(async () => {
  await resetDatabase();
  savedFiles().forEach((file) => fs.rmSync(path.join(uploads.directory, file)));
  token = await createSession(await createUser());
  const category = await createCategory();
  fields = {
    title: 'New Year Concert',
    description: 'An evening of live music',
    categoryId: String(category.id),
    publishAt: '2027-01-02T18:00',
    timeZone: 'Asia/Kolkata',
  };
});
afterAll(async () => {
  fs.rmSync(uploads.directory, { recursive: true, force: true });
  await sequelize.close();
});

describe('POST /api/events', () => {
  test('saves the event with several photos', async () => {
    const res = await create({
      photos: [[images.jpeg, 'स्टेज.jpg'], [images.png, 'b.png'], [images.webp, 'c.webp']],
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'New Year Concert',
      category: { name: 'Music' },
      publishAt: '2027-01-02T12:30:00.000Z',
      timeZone: 'Asia/Kolkata',
      localTime: {
        timeZone: 'Asia/Kolkata',
        dateTime: '2027-01-02T18:00:00+05:30',
        text: '2 Jan 2027, 6:00 PM GMT+5:30',
      },
    });
    expect(res.body.data.photos.map((photo) => [photo.originalName, photo.mimeType])).toEqual([
      ['स्टेज.jpg', 'image/jpeg'],
      ['b.png', 'image/png'],
      ['c.webp', 'image/webp'],
    ]);
    expect(savedFiles()).toHaveLength(3);

    const photo = await request(app).get(res.body.data.photos[1].url);
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(photo.body.equals(images.png)).toBe(true);
  });

  test('records who created the event, and a normal user can create one', async () => {
    const user = await createUser({ username: 'member', role: 'user' });
    const res = await create({ auth: await createSession(user) });
    expect(res.status).toBe(201);
    expect((await Event.findByPk(res.body.data.id)).createdBy).toBe(user.id);
  });

  test('never uses the uploaded name as a file path', async () => {
    await create({ photos: [[images.jpeg, '../../evil.jpg']] });
    expect(savedFiles()).toEqual([expect.stringMatching(/^[0-9a-f-]{36}\.jpg$/)]);
  });

  test('keeps nothing if the database fails while saving', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const lookup = jest.spyOn(Event, 'findByPk').mockRejectedValue(new Error('connection lost'));
    const res = await create();
    lookup.mockRestore();
    log.mockRestore();

    expect(res.status).toBe(500);
    await expectNothingSaved();
  });

  test('needs a login before any file is accepted', async () => {
    expect((await create({ auth: null })).status).toBe(401);
    await expectNothingSaved();
  });
});

describe('field validation', () => {
  test.each([
    ['a missing title', { title: undefined }, 'title', 'Title is required'],
    ['a short title', { title: 'ab' }, 'title', 'Title must have at least 3 characters'],
    ['a long title', { title: 'x'.repeat(151) }, 'title', 'Title must have at most 150 characters'],
    [
      'a short description',
      { description: 'short' },
      'description',
      'Description must have at least 10 characters',
    ],
    ['a missing category', { categoryId: undefined }, 'categoryId', 'Category is required'],
    ['a text category', { categoryId: 'abc' }, 'categoryId', 'Category must be a valid ID'],
    ['an unknown category', { categoryId: '999' }, 'categoryId', 'Category does not exist'],
    [
      'a missing publish time',
      { publishAt: undefined },
      'publishAt',
      'Publish date and time is required',
    ],
    [
      'an empty publish time',
      { publishAt: '' },
      'publishAt',
      'Publish date and time is required',
    ],
    [
      'a publish time with an offset',
      { publishAt: '2027-01-02T18:00:00Z' },
      'publishAt',
      expect.stringContaining('without an offset'),
    ],
    [
      'an impossible date',
      { publishAt: '2027-02-30T10:00' },
      'publishAt',
      'This date and time does not exist in Asia/Kolkata',
    ],
    [
      'a time skipped by a clock change',
      { publishAt: '2027-03-14T02:30', timeZone: 'America/New_York' },
      'publishAt',
      'This date and time does not exist in America/New_York',
    ],
    ['a missing timezone', { timeZone: undefined }, 'timeZone', 'Timezone is required'],
    [
      'an unknown timezone',
      { timeZone: 'Mars/Base' },
      'timeZone',
      'Timezone must be a valid name, for example Asia/Kolkata',
    ],
  ])('rejects %s and removes the photos', async (_label, values, field, message) => {
    const res = await create({ values });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ field, message }]);
    await expectNothingSaved();
  });
});

describe('photo validation', () => {
  const large = Buffer.concat([images.jpeg, Buffer.alloc(uploads.maxFileSizeMb * 1024 * 1024)]);
  const good = [images.jpeg, 'good.jpg'];

  test.each([
    ['no photos', [], 400, 'Add at least one photo'],
    ['a text file', [good, [Buffer.from('hi'), 'a.txt']], 400, 'Only JPEG, PNG and WebP photos are allowed'],
    ['an SVG', [[Buffer.from('<svg/>'), 'a.svg']], 400, 'Only JPEG, PNG and WebP photos are allowed'],
    [
      'a script renamed to .jpg',
      [good, [Buffer.from('<script>alert(1)</script>'), 'fake.jpg']],
      400,
      '"fake.jpg" is not a valid image of its type',
    ],
    ['an empty file', [[Buffer.alloc(0), 'empty.png']], 400, '"empty.png" is not a valid image of its type'],
    ['a photo that is too large', [good, [large, 'big.jpg']], 413, 'Each photo must be 5 MB or smaller'],
    ['too many photos', Array(11).fill(good), 400, 'You can upload up to 10 photos'],
    ['the wrong field name', [[...good, 'images']], 400, 'Send the photos in the "photos" field'],
  ])('rejects %s and keeps no files', async (_label, photos, status, message) => {
    const res = await create({ photos });
    expect(res.status).toBe(status);
    expect(res.body.errors).toEqual([{ field: 'photos', message }]);
    await expectNothingSaved();
  });

  test('reports every missing field together', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .field('title', '');
    expect(res.status).toBe(400);
    expect(res.body.errors.map(({ field }) => field)).toEqual([
      'title',
      'description',
      'categoryId',
      'publishAt',
      'timeZone',
      'photos',
    ]);
  });

  test('rejects form data that was cut off', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'multipart/form-data; boundary=X')
      .send('--X\r\nContent-Disposition: form-data; name="title"\r\n\r\nHello');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('The form data could not be read');
    await expectNothingSaved();
  });
});
