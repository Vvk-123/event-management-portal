const authService = require('../services/authService');

// Express 5 sends errors from async handlers to the error handler by itself.
async function login(req, res) {
  res.json({ success: true, data: await authService.login(req.body) });
}

async function logout(req, res) {
  await authService.logout(req.user.id, req.sessionId);
  res.json({ success: true, message: 'Logged out' });
}

function getMe(req, res) {
  res.json({ success: true, data: req.user });
}

module.exports = { login, logout, getMe };
