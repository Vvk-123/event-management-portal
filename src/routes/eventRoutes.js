const { Router } = require('express');
const { createEvent } = require('../controllers/eventController');
const { authenticate } = require('../middleware/auth');
const { uploadPhotos, discardPhotosOnError } = require('../middleware/uploadPhotos');
const { validateBody } = require('../middleware/validate');
const { createEventSchema } = require('../validators/eventValidator');

const router = Router();

// The login is checked first, so strangers cannot fill the disk with uploads.
router.post(
  '/',
  authenticate,
  uploadPhotos,
  validateBody(createEventSchema),
  createEvent,
  discardPhotosOnError,
);

module.exports = router;
