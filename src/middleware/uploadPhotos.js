const { randomUUID } = require('crypto');
const fs = require('fs');
const multer = require('multer');
const uploads = require('../config/uploads');
const ApiError = require('../utils/ApiError');
const { imageTypes } = require('../utils/imageType');
const { deletePhotoFiles, isRealImage } = require('../utils/photoFiles');

fs.mkdirSync(uploads.directory, { recursive: true });

const photoError = (message, statusCode = 400) =>
  new ApiError(statusCode, 'Validation failed', {
    details: [{ field: uploads.fieldName, message }],
  });

const receiveFiles = multer({
  storage: multer.diskStorage({
    destination: uploads.directory,
    // A random name prevents clashes and keeps user text out of file paths.
    filename: (_req, file, done) =>
      done(null, randomUUID() + imageTypes[file.mimetype].extension),
  }),
  fileFilter: (_req, file, done) =>
    Object.hasOwn(imageTypes, file.mimetype)
      ? done(null, true)
      : done(photoError('Only JPEG, PNG and WebP photos are allowed')),
  limits: {
    files: uploads.maxFiles,
    fileSize: uploads.maxFileSizeMb * 1024 * 1024,
    fields: 20,
    fieldSize: 100 * 1024,
  },
  // Keeps file names in other languages readable.
  defParamCharset: 'utf8',
}).array(uploads.fieldName);

const multerMessages = {
  LIMIT_FILE_SIZE: [`Each photo must be ${uploads.maxFileSizeMb} MB or smaller`, 413],
  LIMIT_FILE_COUNT: [`You can upload up to ${uploads.maxFiles} photos`],
  LIMIT_UNEXPECTED_FILE: [`Send the photos in the "${uploads.fieldName}" field`],
};

function toApiError(err) {
  if (err instanceof ApiError) return err;
  if (multerMessages[err.code]) return photoError(...multerMessages[err.code]);
  // Disk errors have a system call. Anything else means the request was malformed.
  return err.syscall ? err : new ApiError(400, 'The form data could not be read');
}

/** Saves the photos, checks them and adds them to req.body for the field validation. */
function uploadPhotos(req, res, next) {
  receiveFiles(req, res, async (err) => {
    if (err) return next(toApiError(err));
    const photos = req.files ?? [];
    req.body = { ...req.body, photos };

    try {
      const results = await Promise.all(photos.map(isRealImage));
      const fakeIndex = results.indexOf(false);
      if (fakeIndex === -1) return next();
      const { originalname } = photos[fakeIndex];
      return next(photoError(`"${originalname}" is not a valid image of its type`));
    } catch (readError) {
      return next(readError);
    }
  });
}

/** Error handler: if a later step fails, removes the photos that were just saved. */
async function discardPhotosOnError(err, req, _res, next) {
  if (req.files?.length) {
    await deletePhotoFiles(req.files.map(({ filename }) => filename));
  }
  next(err);
}

module.exports = { uploadPhotos, discardPhotosOnError };
