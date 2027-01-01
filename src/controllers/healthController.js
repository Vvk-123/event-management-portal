function getHealth(_req, res) {
  res.json({
    success: true,
    data: { status: 'ok', time: new Date().toISOString() },
  });
}

module.exports = { getHealth };
