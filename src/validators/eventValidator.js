const { z } = require('zod');
const { textField, formIdField } = require('./common');

const createEventSchema = z.object({
  title: textField('Title', { min: 3, max: 150 }),
  description: textField('Description', { min: 10, max: 5000 }),
  categoryId: formIdField('Category'),
  publishAt: z.iso
    .datetime({
      offset: true,
      error: 'Publish time must be a date and time, for example 2027-01-02T12:30:00Z',
    })
    .transform((value) => new Date(value)),
});

module.exports = { createEventSchema };
