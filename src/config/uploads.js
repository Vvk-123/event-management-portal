const os = require('os');
const path = require('path');
const env = require('./env');

// Tests write to a temporary folder, so they never touch real uploads.
const directory =
  env.nodeEnv === 'test'
    ? path.join(os.tmpdir(), `event-portal-test-${process.pid}`)
    : path.resolve(__dirname, '../../uploads');

module.exports = Object.freeze({
  directory,
  publicPath: '/uploads',
  fieldName: 'photos',
  maxFiles: 10,
  maxFileSizeMb: 5,
});
