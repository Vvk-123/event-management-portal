const path = require('path');
const { z } = require('zod');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  quiet: true,
});

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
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
  });
}

module.exports = { ...parseEnv(process.env), parseEnv };
