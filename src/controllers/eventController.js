const eventService = require('../services/eventService');

async function createEvent(req, res) {
  const event = await eventService.createEvent(req.body, req.user);
  res.status(201).json({ success: true, data: event });
}

async function listPublishedEvents(req, res) {
  const { events, pagination } = await eventService.listPublishedEvents(req.query);
  res.json({ success: true, data: events, pagination });
}

async function listAllEvents(req, res) {
  const { events, counts, pagination } = await eventService.listAllEvents({
    ...req.query,
    timeZone: req.query.timeZone ?? req.user.timeZone,
  });
  res.json({ success: true, data: events, counts, pagination });
}

async function softDeleteEvent(req, res) {
  await eventService.softDeleteEvent(req.params.id, req.user);
  res.json({ success: true, message: 'Event deleted. An admin can restore it.' });
}

async function restoreEvent(req, res) {
  await eventService.restoreEvent(req.params.id);
  res.json({ success: true, message: 'Event restored' });
}

async function permanentlyDeleteEvent(req, res) {
  await eventService.permanentlyDeleteEvent(req.params.id);
  res.json({ success: true, message: 'Event and its photos permanently deleted' });
}

module.exports = {
  createEvent,
  listPublishedEvents,
  listAllEvents,
  softDeleteEvent,
  restoreEvent,
  permanentlyDeleteEvent,
};
