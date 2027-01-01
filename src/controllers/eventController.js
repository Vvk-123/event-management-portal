const eventService = require('../services/eventService');

async function createEvent(req, res) {
  const event = await eventService.createEvent(req.body, req.files, req.user);
  res.status(201).json({ success: true, data: event });
}

module.exports = { createEvent };
