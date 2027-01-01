const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define(
  'User',
  {
    name: { type: DataTypes.STRING(100), allowNull: false },
    username: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
      // Saved in lower case, so "Admin" and "admin" are the same user.
      set(value) {
        this.setDataValue(
          'username',
          typeof value === 'string' ? value.trim().toLowerCase() : value,
        );
      },
    },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    role: {
      type: DataTypes.ENUM('admin', 'user'),
      allowNull: false,
      defaultValue: 'user',
    },
    timeZone: { field: 'timezone', type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
    // The only login that is valid now. A new login replaces it.
    currentSessionId: { type: DataTypes.UUID },
  },
  {
    // Secrets are left out of normal queries. Login asks for them by scope.
    defaultScope: { attributes: { exclude: ['passwordHash', 'currentSessionId'] } },
    scopes: { withSecrets: {} },
  },
);

module.exports = User;
