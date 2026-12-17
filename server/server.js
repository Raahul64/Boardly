require('dotenv').config();
const http = require('http');

const connectDB = require('./config/db');
const createApp = require('./app');
const { initSocket } = require('./sockets');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const PORT = process.env.PORT || 5000;

const app = createApp(CLIENT_URL);
const server = http.createServer(app);

const io = initSocket(server, CLIENT_URL);
app.set('io', io);

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Boardly server listening on port ${PORT}`);
  });
});
