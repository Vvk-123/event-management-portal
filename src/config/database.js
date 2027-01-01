const { Sequelize } = require('sequelize');
const env = require('./env');

const sequelize = new Sequelize(env.databaseUrl, {
  dialect: 'postgres',
  logging: false,
  pool: { max: 10, idle: 10000, acquire: 30000 },
  define: {
    // createdAt in JavaScript becomes created_at in PostgreSQL.
    underscored: true,
  },
});

module.exports = sequelize;
