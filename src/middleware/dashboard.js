const fs = require('fs');
const path = require('path');
const { Router, static: serveStatic } = require('express');

const directory = path.resolve(__dirname, '../../dist');
const indexFile = path.join(directory, 'index.html');

const router = Router();

// Built file names contain a hash of their content, so browsers can keep them.
router.use(
  '/assets',
  serveStatic(path.join(directory, 'assets'), { maxAge: '1y', immutable: true }),
);
router.use(serveStatic(directory, { index: false }));

/** React handles the page addresses, so every other page request gets index.html. */
router.get('/{*page}', (req, res, next) => {
  const isPage = req.accepts(['json', 'html']) === 'html' && !path.extname(req.path);
  if (!isPage || !fs.existsSync(indexFile)) return next();
  res.set('Cache-Control', 'no-cache');
  return res.sendFile(indexFile);
});

module.exports = router;
