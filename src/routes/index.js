const { Router } = require('express');
const { getHealth } = require('../controllers/healthController');
const authRoutes = require('./authRoutes');
const categoryRoutes = require('./categoryRoutes');

const router = Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);

module.exports = router;
