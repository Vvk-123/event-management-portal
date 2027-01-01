const { z } = require('zod');

const loginSchema = z.object({
  username: z.string('Username is required').trim().min(1, 'Username is required').max(50),
  password: z.string('Password is required').min(1, 'Password is required').max(200),
});

module.exports = { loginSchema };
