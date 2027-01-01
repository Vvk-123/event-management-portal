const { sequelize } = require('../models');

/** Healthy only if the database answers. Otherwise the error handler sends a 503. */
async function getHealth(_req, res) {
  await sequelize.authenticate();
  res.json({
    success: true,
    data: { status: 'ok', time: new Date().toISOString() },
  });
}

module.exports = { getHealth };
