const categoryService = require('../services/categoryService');

async function listCategories(_req, res) {
  res.json({ success: true, data: await categoryService.getCategoryTree() });
}

async function createCategory(req, res) {
  const category = await categoryService.createCategory(req.body);
  res.status(201).json({ success: true, data: category });
}

module.exports = { listCategories, createCategory };
