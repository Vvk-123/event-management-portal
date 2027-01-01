const { z } = require('zod');

const MAX_INTEGER = 2147483647; // the largest value of a PostgreSQL INTEGER

/** Trimmed, required text. PostgreSQL cannot store the NUL character, so reject it. */
const textField = (label, { min = 1, max }) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .min(min, `${label} must have at least ${min} characters`)
    .max(max, `${label} must have at most ${max} characters`)
    .refine((value) => !value.includes('\0'), `${label} contains an invalid character`);

const idField = (label) =>
  z
    .int(`${label} must be a valid ID`)
    .min(1, `${label} must be a valid ID`)
    .max(MAX_INTEGER, `${label} must be a valid ID`);

/** An ID from a multipart form, where every value arrives as text. */
const formIdField = (label) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .regex(/^\d*$/, `${label} must be a valid ID`)
    .transform(Number)
    .pipe(idField(label));

module.exports = { textField, idField, formIdField };
