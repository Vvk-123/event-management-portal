const { Server } = require('socket.io');
const ApiError = require('../utils/ApiError');
const { readToken } = require('../utils/token');

let io = null;

const roomFor = (sessionId) => `session:${sessionId}`;
const toNotice = ({ code, message }) => ({ code, message });

/** Starts Socket.io. The session check is passed in to avoid a circular import. */
function startSessionSocket(httpServer, authenticateToken) {
  io = new Server(httpServer, { serveClient: false });

  io.on('connection', async (socket) => {
    const { token } = socket.handshake.auth;
    try {
      // Join before checking the database. A login that happens in between is then
      // caught by one of the two: the room message or the check.
      socket.join(roomFor(readToken(token).sessionId));
      await authenticateToken(token);
      socket.emit('session:ready');
    } catch (err) {
      if (err instanceof ApiError) socket.emit('session:ended', toNotice(err));
      else console.error(err);
      socket.disconnect(true);
    }
  });

  return io;
}

/** Tells every open tab of a session that it is over, then disconnects them. */
function endSession(sessionId, error) {
  if (!io) return;
  const room = roomFor(sessionId);
  io.to(room).emit('session:ended', toNotice(error));
  io.in(room).disconnectSockets(true);
}

module.exports = { startSessionSocket, endSession };
