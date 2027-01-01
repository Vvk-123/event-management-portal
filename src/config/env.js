const path = require('path');
const { z } = require('zod');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true,
});

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a PostgreSQL URL, for example postgres://user:password@localhost:5432/event_portal',
});

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    DATABASE_URL: postgresUrl.optional(),
    TEST_DATABASE_URL: postgresUrl.optional(),
    JWT_SECRET: z
      .string('is required')
      .min(32, 'must have at least 32 characters'),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^\d+[mhd]$/, 'must look like 30m, 8h or 1d')
      .default('8h'),
    LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(10),
  })
  .superRefine((values, ctx) => {
    const key = values.NODE_ENV === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
    if (!values[key]) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'is required' });
      return;
    }

    // Tests erase data, so they may only use a database made for testing.
    if (values.NODE_ENV === 'test' && !new URL(values[key]).pathname.endsWith('_test')) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: 'must use a database whose name ends with _test',
      });
    }
  });

/** Validates settings at startup, so a bad value fails early with a clear message. */
function parseEnv(source) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment settings:\n${details}`);
  }

  const values = result.data;
  return Object.freeze({
    nodeEnv: values.NODE_ENV,
    port: values.PORT,
    databaseUrl:
      values.NODE_ENV === 'test' ? values.TEST_DATABASE_URL : values.DATABASE_URL,
    jwtSecret: values.JWT_SECRET,
    jwtExpiresIn: values.JWT_EXPIRES_IN,
    loginMaxAttempts: values.LOGIN_MAX_ATTEMPTS,
  });
}

module.exports = { ...parseEnv(process.env), parseEnv };
