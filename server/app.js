const express = require('express');
const cors = require('cors');

const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const roomRoutes = require('./routes/roomRoutes');
const boardRoutes = require('./routes/boardRoutes');

function createApp(clientUrl = process.env.CLIENT_URL || 'http://localhost:5173') {
  const app = express();

  app.use(
    cors({
      origin: clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/boards', boardRoutes);

  app.use(errorHandler);

  return app;
}

module.exports = createApp;
