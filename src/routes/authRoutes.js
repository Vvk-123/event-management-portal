const { Router } = require('express');
const { login, logout, getMe } = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { createLoginLimiter } = require('../middleware/rateLimit');
const { validateBody } = require('../middleware/validate');
const { loginSchema } = require('../validators/authValidator');

const router = Router();

router.post('/login', createLoginLimiter(), validateBody(loginSchema), login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);

module.exports = router;
