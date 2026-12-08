require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { errorHandler, HttpError } = require('./utils/http');
const apiRoutes = require('./routes');

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ success: true, message: 'API LEMBAR aktif.', data: { status: 'ok' } });
});

app.use('/api', apiRoutes);
app.use((req, res, next) => next(new HttpError(404, 'Endpoint tidak ditemukan.')));
app.use(errorHandler);

module.exports = app;
