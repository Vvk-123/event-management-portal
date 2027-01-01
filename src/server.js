const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { sequelize } = require('./models');
const { startSessionSocket } = require('./realtime/sessionSocket');
const { authenticateToken } = require('./services/authService');

/** Stops taking new requests, lets the current ones finish, then closes the database. */
function shutdown(io, signal) {
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10000).unref();
  // Closing Socket.io also closes the HTTP server.
  io.close(async () => {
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

  const server = http.createServer(app);
  const io = startSessionSocket(server, authenticateToken);

  server.once('error', (err) => fail(`Could not start the server: ${err.message}`));
  server.listen(env.port, () => {
    console.log(`Server running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  process.on('SIGINT', () => shutdown(io, 'SIGINT'));
  process.on('SIGTERM', () => shutdown(io, 'SIGTERM'));
}

start();
