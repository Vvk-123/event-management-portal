const path = require('path');
const express = require('express');
const helmet = require('helmet');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, '../public')));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
