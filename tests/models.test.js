const { sequelize, User, Category, Event, EventPhoto } = require('../src/models');
const { resetDatabase, createUser, createCategory, createEvent } = require('./helpers');

beforeEach(resetDatabase);
afterAll(() => sequelize.close());

describe('User', () => {
  test('username ignores case and must be unique', async () => {
    const user = await createUser({ username: ' Admin ' });
    expect(user.username).toBe('admin');
    await expect(createUser({ username: 'ADMIN' })).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeUniqueConstraintError' }),
    );
  });

  test('normal queries leave out the password hash and session ID', async () => {
    await createUser();
    const plain = (await User.findOne()).toJSON();
    expect(plain).not.toHaveProperty('passwordHash');
    expect(plain).not.toHaveProperty('currentSessionId');

    const full = await User.scope('withSecrets').findOne();
    expect(full.passwordHash).toBe('hash');
  });
});

describe('Category', () => {
  test('supports nested categories', async () => {
    const root = await createCategory({ name: 'Entertainment' });
    const music = await createCategory({ name: 'Music', parentId: root.id });
    await createCategory({ name: 'DJ Night', parentId: music.id });

    const found = await Category.findByPk(music.id, { include: ['parent', 'children'] });
    expect(found.parent.name).toBe('Entertainment');
    expect(found.children.map((child) => child.name)).toEqual(['DJ Night']);
  });

  test.each([['top level', false], ['same parent', true]])(
    'rejects a duplicate name: %s',
    async (_label, nested) => {
      const parentId = nested ? (await createCategory({ name: 'Root' })).id : null;
      await createCategory({ name: 'Music', parentId });
      await expect(createCategory({ name: 'MUSIC', parentId })).rejects.toThrow(
        expect.objectContaining({ name: 'SequelizeUniqueConstraintError' }),
      );
    },
  );

  test('allows the same name under different parents', async () => {
    const a = await createCategory({ name: 'A' });
    const b = await createCategory({ name: 'B' });
    await createCategory({ name: 'Workshops', parentId: a.id });
    await createCategory({ name: 'Workshops', parentId: b.id });
    expect(await Category.count({ where: { name: 'Workshops' } })).toBe(2);
  });

  test('cannot be deleted while it has subcategories', async () => {
    const root = await createCategory();
    await createCategory({ name: 'Child', parentId: root.id });
    await expect(root.destroy()).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' }),
    );
  });
});

describe('Event', () => {
  let event;

  beforeEach(async () => {
    const user = await createUser();
    const category = await createCategory();
    event = await createEvent({ createdBy: user.id, categoryId: category.id });
    await EventPhoto.create({
      eventId: event.id,
      fileName: 'a.jpg',
      originalName: 'photo.jpg',
      mimeType: 'image/jpeg',
      size: 100,
    });
  });

  test('loads its category, creator and photos without secrets', async () => {
    const found = await Event.findByPk(event.id, {
      include: ['category', 'creator', 'photos'],
    });
    expect(found.category.name).toBe('Music');
    expect(found.creator.username).toBe('admin');
    expect(found.creator.toJSON()).not.toHaveProperty('passwordHash');
    expect(found.photos).toHaveLength(1);
  });

  test('keeps the exact UTC publish time', async () => {
    const [[row]] = await sequelize.query(
      `SELECT to_char(publish_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS utc FROM events`,
    );
    expect(row.utc).toBe('2027-01-01 12:30');
  });

  test('soft delete hides the event and restore brings it back', async () => {
    await event.destroy();
    expect(await Event.count()).toBe(0);
    expect(await Event.count({ paranoid: false })).toBe(1);

    await event.restore();
    expect(await Event.count()).toBe(1);
    expect(await EventPhoto.count()).toBe(1);
  });

  test('permanent delete also removes its photo records', async () => {
    await event.destroy({ force: true });
    expect(await Event.count({ paranoid: false })).toBe(0);
    expect(await EventPhoto.count()).toBe(0);
  });

  test('rejects a category that does not exist', async () => {
    await expect(
      createEvent({ createdBy: event.createdBy, categoryId: 999 }),
    ).rejects.toThrow(
      expect.objectContaining({ name: 'SequelizeForeignKeyConstraintError' }),
    );
  });
});
