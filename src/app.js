const path = require('path');
const express = require('express');
const helmet = require('helmet');
const uploads = require('./config/uploads');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, '../public')));
// Photo names are random and never reused, so browsers can keep them for a long time.
app.use(
  uploads.publicPath,
  express.static(uploads.directory, { index: false, maxAge: '30d', immutable: true }),
);

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
