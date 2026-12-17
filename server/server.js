require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const roomRoutes = require('./routes/roomRoutes');
const boardRoutes = require('./routes/boardRoutes');
const { initSocket } = require('./sockets');

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: CLIENT_URL,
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

const io = initSocket(server, CLIENT_URL);
app.set('io', io);

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Boardly server listening on port ${PORT}`);
  });
});

