const { z } = require('zod');
const { textField, idField } = require('./common');

const createCategorySchema = z.object({
  name: textField('Category name', { min: 2, max: 100 }),
  // Leave out, or send null, for a top-level category.
  parentId: idField('Parent category').nullish().transform((id) => id ?? null),
});

module.exports = { createCategorySchema };
