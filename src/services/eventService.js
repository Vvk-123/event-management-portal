const { ForeignKeyConstraintError, Op, QueryTypes } = require('sequelize');
const { sequelize, Category, Event, EventPhoto, User } = require('../models');
const ApiError = require('../utils/ApiError');
const { photoUrl, deletePhotoFiles } = require('../utils/photoFiles');
const { toLocalTime } = require('../utils/timeZone');

const categoryInclude = { model: Category, as: 'category', attributes: ['id', 'name'] };
const creatorInclude = {
  model: User,
  as: 'creator',
  attributes: ['id', 'name', 'username'],
};
const photosInclude = {
  model: EventPhoto,
  as: 'photos',
  attributes: ['id', 'eventId', 'fileName', 'originalName', 'mimeType', 'size'],
  // Loads the photos of all listed events with one extra query. A join would repeat
  // each event for every photo and make paging harder.
  separate: true,
  order: [['id', 'ASC']],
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

function getStatus(event, now) {
  if (event.deletedAt) return 'deleted';
  return event.publishAt <= now ? 'published' : 'waiting';
}

/** Adds the details that only an admin may see. */
const toAdminEvent = (event, timeZone, now) => ({
  ...toPublicEvent(event, timeZone),
  status: getStatus(event, now),
  creator: {
    id: event.creator.id,
    name: event.creator.name,
    username: event.creator.username,
  },
  createdAt: event.createdAt,
  deletedAt: event.deletedAt,
});

const toPagination = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

/** Saves the event and its photo details together: either all of it is saved or none. */
async function createEvent({ photos, ...values }, user) {
  try {
    return await sequelize.transaction(async (transaction) => {
      const event = await Event.create(
        { ...values, createdBy: user.id },
        { transaction },
      );
      await EventPhoto.bulkCreate(
        photos.map(({ filename, originalname, mimetype, size }) => ({
          eventId: event.id,
          fileName: filename,
          originalName: originalname.slice(-255),
          mimeType: mimetype,
          size,
        })),
        { transaction },
      );
      // Read before the commit. If this failed after it, the event would stay saved
      // while the upload middleware removes its photo files.
      return toPublicEvent(
        await Event.findByPk(event.id, {
          include: [categoryInclude, photosInclude],
          transaction,
        }),
      );
    });
  } catch (err) {
    if (err instanceof ForeignKeyConstraintError) {
      throw new ApiError(400, 'Validation failed', {
        details: [{ field: 'categoryId', message: 'Category does not exist' }],
      });
    }
    throw err;
  }
}

/**
 * Lists events whose publish time has passed, newest first. Comparing the time on
 * every request means an event appears by itself, without a scheduled job.
 * Deleted events are left out because the model is paranoid.
 */
async function listPublishedEvents({ timeZone, page, limit }) {
  const { rows, count } = await Event.findAndCountAll({
    where: { publishAt: { [Op.lte]: new Date() } },
    include: [categoryInclude, photosInclude],
    order: [['publishAt', 'DESC'], ['id', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  });

  return {
    events: rows.map((event) => toPublicEvent(event, timeZone)),
    pagination: toPagination(page, limit, count),
  };
}

/** Counts the events of every status with one query. */
async function countByStatus(now) {
  const [counts] = await sequelize.query(
    `SELECT COUNT(*)::int AS "all",
            COUNT(*) FILTER (WHERE deleted_at IS NULL AND publish_at <= :now)::int AS published,
            COUNT(*) FILTER (WHERE deleted_at IS NULL AND publish_at > :now)::int AS waiting,
            COUNT(*) FILTER (WHERE deleted_at IS NOT NULL)::int AS deleted
       FROM events`,
    { replacements: { now }, type: QueryTypes.SELECT },
  );
  return counts;
}

/** Lists events of any status for the admin, with their creator and photo details. */
async function listAllEvents({ status, timeZone, page, limit }) {
  // One "now" for the filter, the counts and the labels, so they always agree.
  const now = new Date();
  const filters = {
    all: {},
    published: { deletedAt: null, publishAt: { [Op.lte]: now } },
    waiting: { deletedAt: null, publishAt: { [Op.gt]: now } },
    deleted: { deletedAt: { [Op.ne]: null } },
  };

  const [events, counts] = await Promise.all([
    Event.findAll({
      where: filters[status],
      paranoid: false,
      include: [categoryInclude, creatorInclude, photosInclude],
      order: [['publishAt', 'DESC'], ['id', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    }),
    countByStatus(now),
  ]);

  return {
    events: events.map((event) => toAdminEvent(event, timeZone, now)),
    counts,
    pagination: toPagination(page, limit, counts[status]),
  };
}

const eventNotFound = () => new ApiError(404, 'Event not found', { code: 'EVENT_NOT_FOUND' });

/** Hides an event but keeps its record and photos. For its creator or an admin. */
async function softDeleteEvent(id, user) {
  const event = await Event.findByPk(id);
  if (!event) throw eventNotFound();
  if (user.role !== 'admin' && event.createdBy !== user.id) {
    throw new ApiError(403, 'You can delete only your own events', { code: 'FORBIDDEN' });
  }
  await event.destroy();
}

async function restoreEvent(id) {
  const event = await Event.findByPk(id, { paranoid: false });
  if (!event) throw eventNotFound();
  if (!event.deletedAt) {
    throw new ApiError(409, 'This event is not deleted', { code: 'EVENT_NOT_DELETED' });
  }
  await event.restore();
}

/** Removes an event, its photo records and its photo files. This cannot be undone. */
async function permanentlyDeleteEvent(id) {
  const fileNames = await sequelize.transaction(async (transaction) => {
    const photos = await EventPhoto.findAll({
      where: { eventId: id },
      attributes: ['fileName'],
      transaction,
    });
    // The photo records go with the event, through ON DELETE CASCADE.
    const deleted = await Event.destroy({ where: { id }, force: true, transaction });
    if (!deleted) throw eventNotFound();
    return photos.map(({ fileName }) => fileName);
  });

  // Files cannot be rolled back, so they are deleted only after the database is done.
  await deletePhotoFiles(fileNames);
}

module.exports = {
  createEvent,
  listPublishedEvents,
  listAllEvents,
  softDeleteEvent,
  restoreEvent,
  permanentlyDeleteEvent,
};
