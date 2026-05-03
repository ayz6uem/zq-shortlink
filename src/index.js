require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(async (req, res, next) => {
  try {
    await db.init();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Database initialization failed'
    });
  }
});

const shortLinksRouter = require('./routes/shortLinks');
const ShortLink = require('./models/ShortLink');

app.use('/api/links', shortLinksRouter);

app.delete('/api/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;
    const deleted = ShortLink.deleteByShortCode(shortCode);

    if (!deleted) {
      return res.status(404).json({
        error: 'SHORT_CODE_NOT_FOUND',
        message: 'Short code not found'
      });
    }

    return res.status(204).send();
  } catch (error) {
    console.error('Error deleting short link:', error);
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Internal server error'
    });
  }
});

app.get('/', (req, res) => {
  res.json({
    message: 'Short Link API',
    endpoints: {
      create: 'POST /api/links',
      redirect: 'GET /api/links/:shortCode',
      stats: 'GET /api/links/:shortCode/stats',
      update: 'PUT /api/links/:shortCode',
      delete: 'DELETE /api/:shortCode'
    }
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Internal server error'
  });
});

async function startServer() {
  try {
    await db.init();
    app.listen(PORT, () => {
      console.log(`Short Link API server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
