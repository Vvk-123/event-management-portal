const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Category = sequelize.define('Category', {
  name: { type: DataTypes.STRING(100), allowNull: false },
  // Empty for a top-level category.
  parentId: { type: DataTypes.INTEGER },
});

module.exports = Category;
