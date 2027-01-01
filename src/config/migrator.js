const fs = require('fs');
const path = require('path');
const { Umzug, SequelizeStorage } = require('umzug');
const sequelize = require('./database');

const migrationsDir = path.join(__dirname, '../migrations');

/** Runs one migration step in a transaction, so a failure leaves no half-made tables. */
function inTransaction(step) {
  return ({ context: queryInterface }) =>
    sequelize.transaction((transaction) => step({ queryInterface, transaction }));
}

const migrations = fs
  .readdirSync(migrationsDir)
  .filter((file) => file.endsWith('.js'))
  .sort()
  .map((file) => {
    const { up, down } = require(path.join(migrationsDir, file));
    return {
      name: path.basename(file, '.js'),
      up: inTransaction(up),
      down: inTransaction(down),
    };
  });

const migrator = new Umzug({
  migrations,
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize }),
  logger: undefined,
});

module.exports = migrator;
