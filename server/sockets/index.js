const { Server } = require('socket.io');
const { authenticateToken } = require('../middleware/authMiddleware');
const { registerRoomHandlers } = require('./roomHandlers');

/**
 * Initializes Socket.IO on the HTTP server, applies JWT authentication
 * to every incoming socket handshake, and registers board event handlers.
 */
function initSocket(httpServer, clientUrl) {
  const io = new Server(httpServer, {
    cors: {
      origin: clientUrl,
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
    },
  });

  // Authenticate every socket connection via JWT before allowing room events
  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const headerAuth = socket.handshake.headers?.authorization || '';
      const bearerToken = headerAuth.startsWith('Bearer ')
        ? headerAuth.slice(7).trim()
        : null;

      const user = await authenticateToken(authToken || bearerToken);
      socket.user = user;
      return next();
    } catch (error) {
      return next(new Error(error.message || 'Socket authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    registerRoomHandlers(io, socket);
  });

  return io;
}

module.exports = { initSocket };

