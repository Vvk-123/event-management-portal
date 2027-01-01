const app = require('./app');
const env = require('./config/env');

const server = app.listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`Server running at http://localhost:${env.port} (${env.nodeEnv})`);
});

/** Stops taking new requests and lets the current ones finish. */
function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
