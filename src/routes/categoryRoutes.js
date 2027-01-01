const { Router } = require('express');
const {
  listCategories,
  createCategory,
} = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { createCategorySchema } = require('../validators/categoryValidator');

const router = Router();

router.use(authenticate);

router.get('/', listCategories);
router.post('/', authorize('admin'), validateBody(createCategorySchema), createCategory);

module.exports = router;
