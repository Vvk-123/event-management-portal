/** Lets the admin list read events in order from an index, as the public list does. */
async function up({ queryInterface, transaction }) {
  // Covers the public list too, so the older index on active events is not needed.
  await queryInterface.addIndex('events', ['publish_at', 'id'], {
    name: 'events_publish_at_id',
    transaction,
  });
  // Few events are deleted, so this index is small and serves only the Deleted tab.
  await queryInterface.sequelize.query(
    `CREATE INDEX events_deleted_publish_at ON events (publish_at, id)
      WHERE deleted_at IS NOT NULL`,
    { transaction },
  );
  await queryInterface.removeIndex('events', 'events_active_publish_at', { transaction });
}

async function down({ queryInterface, transaction }) {
  await queryInterface.addIndex('events', ['publish_at'], {
    name: 'events_active_publish_at',
    where: { deleted_at: null },
    transaction,
  });
  await queryInterface.removeIndex('events', 'events_deleted_publish_at', { transaction });
  await queryInterface.removeIndex('events', 'events_publish_at_id', { transaction });
}

module.exports = { up, down };
