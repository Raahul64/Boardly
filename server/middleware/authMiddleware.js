const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Verifies a JWT string and returns the corresponding User document.
 * Shared between HTTP auth middleware and Socket.IO handshake auth.
 */
async function authenticateToken(token) {
  if (!token) {
    const err = new Error('Authentication token is required');
    err.statusCode = 401;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    const err = new Error('Invalid or expired authentication token');
    err.statusCode = 401;
    throw err;
  }

  const user = await User.findById(decoded.userId).select('-passwordHash');
  if (!user) {
    const err = new Error('User account not found');
    err.statusCode = 401;
    throw err;
  }

  return user;
}

/**
 * Express middleware that requires a valid Bearer JWT in the Authorization header.
 */
async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized, missing Bearer token' });
    }

    const token = authHeader.slice(7).trim();
    req.user = await authenticateToken(token);
    return next();
  } catch (error) {
    return res.status(error.statusCode || 401).json({ message: error.message });
  }
}

module.exports = { protect, authenticateToken };

