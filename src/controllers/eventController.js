const eventService = require('../services/eventService');

async function createEvent(req, res) {
  const event = await eventService.createEvent(req.body, req.files, req.user);
  res.status(201).json({ success: true, data: event });
}

async function listPublishedEvents(req, res) {
  const { events, pagination } = await eventService.listPublishedEvents(req.query);
  res.json({ success: true, data: events, pagination });
}

module.exports = { createEvent, listPublishedEvents };
