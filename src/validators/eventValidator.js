const { z } = require('zod');
const { localToUtc } = require('../utils/timeZone');
const { textField, formIdField, timeZoneField } = require('./common');

const LOCAL_DATE_TIME = /^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

const createEventSchema = z
  .object({
    title: textField('Title', { min: 3, max: 150 }),
    description: textField('Description', { min: 10, max: 5000 }),
    categoryId: formIdField('Category'),
    // The date and time on the clock in the chosen timezone, without an offset.
    publishAt: z
      .string('Publish date and time is required')
      .min(1, 'Publish date and time is required')
      .regex(
        LOCAL_DATE_TIME,
        'Publish date and time must look like 2027-01-02T18:00, without an offset',
      ),
    timeZone: timeZoneField(),
    // Already checked and saved by the upload middleware.
    photos: z.array(z.any()).min(1, 'Add at least one photo'),
  })
  .transform((values, ctx) => {
    const publishAt = localToUtc(values.publishAt, values.timeZone);
    if (!publishAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['publishAt'],
        message: `This date and time does not exist in ${values.timeZone}`,
      });
      return z.NEVER;
    }
    return { ...values, publishAt };
  });

const pageField = (label, { fallback, max }) =>
  z.coerce
    .number(`${label} must be a number`)
    .int(`${label} must be a whole number`)
    .min(1, `${label} must be 1 or more`)
    .max(max, `${label} must be ${max} or less`)
    .default(fallback);

const listEventsSchema = z.object({
  timeZone: timeZoneField().default('UTC'),
  page: pageField('Page', { fallback: 1, max: 100000 }),
  limit: pageField('Limit', { fallback: 10, max: 50 }),
});

const EVENT_STATUSES = ['all', 'published', 'waiting', 'deleted'];

const listAllEventsSchema = listEventsSchema.extend({
  // If left out, the controller uses the timezone of the logged-in admin.
  timeZone: timeZoneField().optional(),
  status: z
    .enum(EVENT_STATUSES, `Status must be one of: ${EVENT_STATUSES.join(', ')}`)
    .default('all'),
});

const eventIdSchema = z.object({ id: formIdField('Event ID') });

module.exports = {
  createEventSchema,
  listEventsSchema,
  listAllEventsSchema,
  eventIdSchema,
};
