const { Router } = require('express');
const {
  createEvent,
  listPublishedEvents,
  listAllEvents,
  softDeleteEvent,
  restoreEvent,
  permanentlyDeleteEvent,
} = require('../controllers/eventController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadPhotos, discardPhotosOnError } = require('../middleware/uploadPhotos');
const {
  validateBody,
  validateQuery,
  validateParams,
} = require('../middleware/validate');
const {
  createEventSchema,
  listEventsSchema,
  listAllEventsSchema,
  eventIdSchema,
} = require('../validators/eventValidator');

const router = Router();

// Open to everyone, without a login.
router.get('/public', validateQuery(listEventsSchema), listPublishedEvents);

router.get(
  '/',
  authenticate,
  authorize('admin'),
  validateQuery(listAllEventsSchema),
  listAllEvents,
);

// The login is checked first, so strangers cannot fill the disk with uploads.
router.post(
  '/',
  authenticate,
  uploadPhotos,
  validateBody(createEventSchema),
  createEvent,
  discardPhotosOnError,
);

const checkId = validateParams(eventIdSchema);
const adminOnly = [authenticate, authorize('admin'), checkId];

router.delete('/:id', authenticate, checkId, softDeleteEvent);
router.post('/:id/restore', adminOnly, restoreEvent);
router.delete('/:id/permanent', adminOnly, permanentlyDeleteEvent);

module.exports = router;
