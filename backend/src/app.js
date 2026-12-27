const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const pool = require('./config/db');
const { notFound, errorHandler } = require('./middlewares/error.middleware');
const authRoutes = require('./routes/auth.routes');

const app = express();
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

app.use(helmet());
app.use(cors({ origin: frontendUrl }));
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/v1/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      success: true,
      message: 'API is healthy',
      data: { database: 'connected' },
    });
  } catch (err) {
    err.statusCode = 503;
    err.message = 'Database is unavailable';
    throw err;
  }
});

app.use('/api/v1/auth', authRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
