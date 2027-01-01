const { ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize');
const { Category } = require('../models');
const ApiError = require('../utils/ApiError');
const buildTree = require('../utils/buildTree');

const toPublicCategory = ({ id, name, parentId }) => ({ id, name, parentId });

/** Reads all categories with one query and nests them in memory. */
async function getCategoryTree() {
  const rows = await Category.findAll({
    attributes: ['id', 'name', 'parentId'],
    order: [['name', 'ASC'], ['id', 'ASC']],
    raw: true,
  });
  return buildTree(rows);
}

/**
 * The database checks that the parent exists and the name is free. That saves two
 * queries and stays correct when two admins save at the same moment.
 */
async function createCategory({ name, parentId }) {
  try {
    return toPublicCategory(await Category.create({ name, parentId }));
  } catch (err) {
    if (err instanceof UniqueConstraintError) {
      throw new ApiError(409, `"${name}" already exists at this level`, {
        code: 'CATEGORY_EXISTS',
      });
    }
    if (err instanceof ForeignKeyConstraintError) {
      throw new ApiError(400, 'Validation failed', {
        details: [{ field: 'parentId', message: 'Parent category does not exist' }],
      });
    }
    throw err;
  }
}

module.exports = { getCategoryTree, createCategory };
