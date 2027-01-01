/** Rebuilds the test database once before all tests. Also proves that "down" works. */
module.exports = async () => {
  const migrator = require('../src/config/migrator');
  const sequelize = require('../src/config/database');
  try {
    await migrator.up();
    await migrator.down({ to: 0 });
    await migrator.up();
  } finally {
    await sequelize.close();
  }
};
