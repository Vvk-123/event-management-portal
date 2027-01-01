const { z } = require('zod');
const { textField } = require('./common');

const loginSchema = z.object({
  username: textField('Username', { max: 50 }),
  // Not trimmed, because spaces can be part of a password.
  password: z.string('Password is required').min(1, 'Password is required').max(200),
});

module.exports = { loginSchema };
