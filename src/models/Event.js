const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Event = sequelize.define(
  'Event',
  {
    title: { type: DataTypes.STRING(150), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    categoryId: { type: DataTypes.INTEGER, allowNull: false },
    createdBy: { type: DataTypes.INTEGER, allowNull: false },
    // Always UTC. The event is published once this time has passed.
    publishAt: { type: DataTypes.DATE, allowNull: false },
    // The IANA timezone chosen while scheduling, such as Asia/Kolkata.
    timeZone: { field: 'timezone', type: DataTypes.STRING(64), allowNull: false },
  },
  {
    // destroy() sets deletedAt and restore() clears it.
    paranoid: true,
  },
);

module.exports = Event;
