const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const EventPhoto = sequelize.define('EventPhoto', {
  eventId: { type: DataTypes.INTEGER, allowNull: false },
  fileName: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  originalName: { type: DataTypes.STRING(255), allowNull: false },
  mimeType: { type: DataTypes.STRING(50), allowNull: false },
  size: { type: DataTypes.INTEGER, allowNull: false },
});

module.exports = EventPhoto;
