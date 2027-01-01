const app = require('./app');
const env = require('./config/env');
const { sequelize } = require('./models');

/** Stops taking new requests, lets the current ones finish, then closes the database. */
function shutdown(server, signal) {
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function start() {
  try {
    await sequelize.authenticate();
  } catch (err) {
    fail(`Could not connect to PostgreSQL: ${err.message || err.name}`);
  }

  const server = app.listen(env.port, (err) => {
    if (err) fail(`Could not start the server: ${err.message}`);
    console.log(`Server running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  process.on('SIGINT', () => shutdown(server, 'SIGINT'));
  process.on('SIGTERM', () => shutdown(server, 'SIGTERM'));
}

start();
