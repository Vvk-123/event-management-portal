const { ForeignKeyConstraintError } = require('sequelize');
const { sequelize, Category, Event, EventPhoto } = require('../models');
const ApiError = require('../utils/ApiError');
const { photoUrl } = require('../utils/photoFiles');
const { toLocalTime } = require('../utils/timeZone');

const categoryInclude = { model: Category, as: 'category', attributes: ['id', 'name'] };
const photosInclude = {
  model: EventPhoto,
  as: 'photos',
  attributes: ['id', 'fileName', 'originalName', 'mimeType', 'size'],
};

const toPublicPhoto = ({ id, fileName, originalName, mimeType, size }) => ({
  id,
  url: photoUrl(fileName),
  originalName,
  mimeType,
  size,
});

/** Shows the publish time in the timezone of the reader, or of the event if not given. */
const toPublicEvent = (event, timeZone = event.timeZone) => ({
  id: event.id,
  title: event.title,
  description: event.description,
  category: { id: event.category.id, name: event.category.name },
  photos: event.photos.map(toPublicPhoto),
  publishAt: event.publishAt,
  timeZone: event.timeZone,
  localTime: toLocalTime(event.publishAt, timeZone),
});

/** Saves the event and its photo details together: either all of it is saved or none. */
async function createEvent(values, files, user) {
  try {
    const eventId = await sequelize.transaction(async (transaction) => {
      const event = await Event.create(
        { ...values, createdBy: user.id },
        { transaction },
      );
      await EventPhoto.bulkCreate(
        files.map(({ filename, originalname, mimetype, size }) => ({
          eventId: event.id,
          fileName: filename,
          originalName: originalname.slice(-255),
          mimeType: mimetype,
          size,
        })),
        { transaction },
      );
      return event.id;
    });

    return toPublicEvent(
      await Event.findByPk(eventId, {
        include: [categoryInclude, photosInclude],
        order: [[{ model: EventPhoto, as: 'photos' }, 'id', 'ASC']],
      }),
    );
  } catch (err) {
    if (err instanceof ForeignKeyConstraintError) {
      throw new ApiError(400, 'Validation failed', {
        details: [{ field: 'categoryId', message: 'Category does not exist' }],
      });
    }
    throw err;
  }
}

module.exports = { createEvent };
