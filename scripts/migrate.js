/** Usage: node scripts/migrate.js up | down */
const sequelize = require('../src/config/database');
const migrator = require('../src/config/migrator');

async function main() {
  const direction = process.argv[2];
  if (!['up', 'down'].includes(direction)) {
    throw new Error('Use "up" to apply migrations or "down" to undo the last one');
  }

  const changed = await migrator[direction]();
  const verb = direction === 'up' ? 'Applied' : 'Undone';
  console.log(
    changed.length
      ? changed.map(({ name }) => `${verb}: ${name}`).join('\n')
      : 'Nothing to change',
  );
}

main()
  .catch((err) => {
    console.error(`Migration failed: ${err.cause?.message || err.message}`);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
