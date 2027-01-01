const { DataTypes } = require('sequelize');

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true };
const required = (type) => ({ type, allowNull: false });
const timestamps = {
  created_at: required(DataTypes.DATE),
  updated_at: required(DataTypes.DATE),
};
// NO ACTION blocks deleting a row that is still in use. RESTRICT does too, but
// PostgreSQL 18 gives it a new error code that Sequelize does not recognise.
const reference = (table, onDelete, allowNull = false) => ({
  type: DataTypes.INTEGER,
  allowNull,
  references: { model: table, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete,
});

async function up({ queryInterface, transaction }) {
  const options = { transaction };

  await queryInterface.createTable(
    'users',
    {
      id,
      name: required(DataTypes.STRING(100)),
      username: { ...required(DataTypes.STRING(50)), unique: true },
      password_hash: required(DataTypes.STRING(100)),
      role: { ...required(DataTypes.ENUM('admin', 'user')), defaultValue: 'user' },
      timezone: { ...required(DataTypes.STRING(64)), defaultValue: 'UTC' },
      current_session_id: { type: DataTypes.UUID },
      ...timestamps,
    },
    options,
  );

  await queryInterface.createTable(
    'categories',
    {
      id,
      name: required(DataTypes.STRING(100)),
      // A category that still has subcategories cannot be deleted.
      parent_id: reference('categories', 'NO ACTION', true),
      ...timestamps,
    },
    options,
  );

  await queryInterface.createTable(
    'events',
    {
      id,
      title: required(DataTypes.STRING(150)),
      description: required(DataTypes.TEXT),
      category_id: reference('categories', 'NO ACTION'),
      created_by: reference('users', 'NO ACTION'),
      publish_at: required(DataTypes.DATE),
      timezone: required(DataTypes.STRING(64)),
      deleted_at: { type: DataTypes.DATE },
      ...timestamps,
    },
    options,
  );

  await queryInterface.createTable(
    'event_photos',
    {
      id,
      event_id: reference('events', 'CASCADE'),
      file_name: { ...required(DataTypes.STRING(255)), unique: true },
      original_name: required(DataTypes.STRING(255)),
      mime_type: required(DataTypes.STRING(50)),
      size: required(DataTypes.INTEGER),
      ...timestamps,
    },
    options,
  );

  // Names are unique under the same parent, ignoring upper and lower case.
  // COALESCE is needed because PostgreSQL treats NULL parents as different values.
  await queryInterface.sequelize.query(
    `CREATE UNIQUE INDEX categories_parent_name_unique
       ON categories (COALESCE(parent_id, 0), LOWER(name))`,
    options,
  );
  await queryInterface.addIndex('categories', ['parent_id'], options);

  // The public list only reads events that are not deleted, newest first.
  await queryInterface.addIndex('events', ['publish_at'], {
    ...options,
    name: 'events_active_publish_at',
    where: { deleted_at: null },
  });
  await queryInterface.addIndex('events', ['category_id'], options);
  await queryInterface.addIndex('events', ['created_by'], options);
  await queryInterface.addIndex('event_photos', ['event_id'], options);
}

async function down({ queryInterface, transaction }) {
  for (const table of ['event_photos', 'events', 'categories', 'users']) {
    await queryInterface.dropTable(table, { transaction });
  }
  await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_users_role"', {
    transaction,
  });
}

module.exports = { up, down };
