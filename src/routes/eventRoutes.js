const { Router } = require('express');
const {
  createEvent,
  listPublishedEvents,
} = require('../controllers/eventController');
const { authenticate } = require('../middleware/auth');
const { uploadPhotos, discardPhotosOnError } = require('../middleware/uploadPhotos');
const { validateBody, validateQuery } = require('../middleware/validate');
const {
  createEventSchema,
  listEventsSchema,
} = require('../validators/eventValidator');

const router = Router();

// Open to everyone, without a login.
router.get('/public', validateQuery(listEventsSchema), listPublishedEvents);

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
