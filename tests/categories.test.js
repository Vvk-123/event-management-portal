const request = require('supertest');
const app = require('../src/app');
const { sequelize, Category } = require('../src/models');
const { resetDatabase, createUser, createCategory, createSession } = require('./helpers');

let adminToken;

const list = (token = adminToken) =>
  request(app).get('/api/categories').set('Authorization', `Bearer ${token}`);
const create = (body, token = adminToken) =>
  request(app).post('/api/categories').set('Authorization', `Bearer ${token}`).send(body);

beforeEach(async () => {
  await resetDatabase();
  adminToken = await createSession(await createUser());
});
afterAll(() => sequelize.close());

describe('GET /api/categories', () => {
  test('returns the full nested tree, sorted by name', async () => {
    const entertainment = await createCategory({ name: 'Entertainment' });
    const music = await createCategory({ name: 'Music', parentId: entertainment.id });
    await createCategory({ name: 'Dance', parentId: entertainment.id });
    await createCategory({ name: 'Live Concert', parentId: music.id });
    await createCategory({ name: 'DJ Night', parentId: music.id });
    await createCategory({ name: 'Business' });

    const res = await list();
    const names = (nodes) => nodes.map(({ name, children }) => [name, names(children)]);

    expect(res.status).toBe(200);
    expect(names(res.body.data)).toEqual([
      ['Business', []],
      ['Entertainment', [['Dance', []], ['Music', [['DJ Night', []], ['Live Concert', []]]]]],
    ]);
  });

  test('reads a deep tree with a single category query', async () => {
    let parentId = null;
    for (let level = 1; level <= 50; level += 1) {
      parentId = (await createCategory({ name: `Level ${level}`, parentId })).id;
    }

    const findAll = jest.spyOn(Category, 'findAll');
    let [node] = (await list()).body.data;
    expect(findAll).toHaveBeenCalledTimes(1);
    findAll.mockRestore();

    let depth = 1;
    while (node.children.length) {
      [node] = node.children;
      depth += 1;
    }
    expect(depth).toBe(50);
  });

  test('compresses a large answer', async () => {
    for (let i = 1; i <= 30; i += 1) await createCategory({ name: `Category ${i}` });
    expect((await list()).headers['content-encoding']).toMatch(/gzip|br/);
  });

  test('returns an empty list when there are no categories', async () => {
    expect((await list()).body.data).toEqual([]);
  });
});

describe('POST /api/categories', () => {
  test('adds a top-level category and a subcategory', async () => {
    const root = await create({ name: '  Technology ' });
    expect(root.status).toBe(201);
    expect(root.body.data).toEqual({
      id: expect.any(Number),
      name: 'Technology',
      parentId: null,
    });

    const child = await create({ name: 'Workshops', parentId: root.body.data.id });
    expect(child.status).toBe(201);
    expect(child.body.data.parentId).toBe(root.body.data.id);
  });

  test('rejects a repeated name at the same level only', async () => {
    const root = (await create({ name: 'Music' })).body.data;
    const repeated = await create({ name: 'MUSIC' });
    expect(repeated.status).toBe(409);
    expect(repeated.body.code).toBe('CATEGORY_EXISTS');
    expect((await create({ name: 'Music', parentId: root.id })).status).toBe(201);
  });

  test('saves only one of two identical requests sent together', async () => {
    const results = await Promise.all([create({ name: 'Art' }), create({ name: 'Art' })]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  });

  test.each([
    ['a missing name', {}, 'name', 'Category name is required'],
    ['a blank name', { name: '   ' }, 'name', 'Category name is required'],
    ['a short name', { name: 'A' }, 'name', 'Category name must have at least 2 characters'],
    [
      'a long name',
      { name: 'x'.repeat(101) },
      'name',
      'Category name must have at most 100 characters',
    ],
    ['a NUL character', { name: 'ab\0c' }, 'name', 'Category name contains an invalid character'],
    ['a text parent', { name: 'Art', parentId: 'abc' }, 'parentId', 'Parent category must be a valid ID'],
    ['a huge parent', { name: 'Art', parentId: 2 ** 40 }, 'parentId', 'Parent category must be a valid ID'],
    ['an unknown parent', { name: 'Art', parentId: 999 }, 'parentId', 'Parent category does not exist'],
  ])('rejects %s', async (_label, body, field, message) => {
    const res = await create(body);
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ field, message }]);
    expect(await Category.count()).toBe(0);
  });
});

describe('access', () => {
  test('a normal user can view categories but not add them', async () => {
    const user = await createUser({ username: 'viewer', role: 'user' });
    const token = await createSession(user);
    expect((await list(token)).status).toBe(200);
    expect((await create({ name: 'Art' }, token)).status).toBe(403);
  });

  test('needs a login', async () => {
    expect((await request(app).get('/api/categories')).status).toBe(401);
    expect((await request(app).post('/api/categories').send({ name: 'Art' })).status).toBe(401);
  });
});
