const mongoose = require('mongoose');
const Room = require('../models/Room');

/**
 * Extracts a string ID whether the field is populated or a raw ObjectId.
 */
function extractId(ref) {
  if (!ref) return null;
  return ref._id ? ref._id.toString() : ref.toString();
}

/**
 * Resolves a user's effective role in a room: 'owner' | 'edit' | 'view' | null.
 */
function getUserRoomRole(room, userId) {
  if (!room || !userId) return null;
  const targetId = userId.toString();

  if (extractId(room.owner) === targetId) {
    return 'owner';
  }

  const member = (room.members || []).find((m) => extractId(m.user) === targetId);
  return member ? member.role : null;
}

/**
 * Middleware factory enforcing room membership and minimum role ('view' | 'edit' | 'owner').
 * Reads room ID from req.params.id or req.params.roomId and attaches req.room and req.roomRole.
 */
function requireRoomRole(minRole = 'view') {
  const rank = { view: 1, edit: 2, owner: 3 };

  return async (req, res, next) => {
    try {
      const roomId = req.params.id || req.params.roomId;
      if (!roomId) {
        return res.status(400).json({ message: 'Room ID is required' });
      }
      if (!mongoose.Types.ObjectId.isValid(roomId) || !/^[a-f\d]{24}$/i.test(String(roomId))) {
        return res.status(400).json({ message: 'Invalid board identifier' });
      }

      const room = await Room.findById(roomId);
      if (!room) {
        return res.status(404).json({ message: 'Board not found' });
      }

      const role = getUserRoomRole(room, req.user._id);
      if (!role) {
        return res.status(403).json({ message: 'You are not a member of this board' });
      }

      if (rank[role] < rank[minRole]) {
        return res.status(403).json({
          message:
            minRole === 'owner'
              ? 'Only the board owner can perform this action'
              : 'View-only members cannot modify this board',
        });
      }

      req.room = room;
      req.roomRole = role;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  extractId,
  getUserRoomRole,
  requireRoomRole,
};

