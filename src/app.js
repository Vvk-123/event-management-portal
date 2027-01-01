const compression = require('compression');
const express = require('express');
const helmet = require('helmet');
const uploads = require('./config/uploads');
const dashboard = require('./middleware/dashboard');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // blob: shows a preview of photos before they are uploaded.
        imgSrc: ["'self'", 'data:', 'blob:'],
        // Safari would otherwise switch http://localhost to https and load nothing.
        upgradeInsecureRequests: null,
      },
    },
  }),
);
app.use(compression());
app.use(express.json({ limit: '100kb' }));
// Photo names are random and never reused, so browsers can keep them for a long time.
app.use(
  uploads.publicPath,
  express.static(uploads.directory, { index: false, maxAge: '30d', immutable: true }),
);

// Answers can be private and change with time, so browsers must not store them.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', routes);
app.use(['/api', uploads.publicPath], notFound);
app.use(dashboard);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
