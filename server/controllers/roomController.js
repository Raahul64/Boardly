const Room = require('../models/Room');
const BoardElement = require('../models/BoardElement');
const { extractId, getUserRoomRole } = require('../middleware/roleMiddleware');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

async function generateUniqueRoomCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    }
    const exists = await Room.exists({ roomCode: code });
    if (!exists) return code;
  }
  throw new Error('Failed to generate a unique room code');
}

function serializeRoom(room, currentUserId, elementCount = 0) {
  const ownerId = extractId(room.owner);
  const myRole = getUserRoomRole(room, currentUserId);

  // Build deduplicated participant list with owner first
  const participants = [];
  const seenIds = new Set();
  if (room.owner && typeof room.owner === 'object' && room.owner.name) {
    seenIds.add(ownerId);
    participants.push({
      _id: ownerId,
      name: room.owner.name,
      email: room.owner.email,
      role: 'owner',
    });
  }

  for (const member of room.members || []) {
    const memberId = extractId(member.user);
    if (!memberId || seenIds.has(memberId)) continue;
    seenIds.add(memberId);
    if (member.user && typeof member.user === 'object' && member.user.name) {
      participants.push({
        _id: memberId,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
      });
    }
  }

  return {
    _id: room._id,
    name: room.name,
    roomCode: room.roomCode,
    owner: room.owner,
    role: myRole,
    participants,
    elementCount,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

/**
 * POST /api/rooms
 * Creates a new board room; creator becomes owner with edit access.
 */
async function createRoom(req, res, next) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Board name is required' });
    }

    const roomCode = await generateUniqueRoomCode();
    const room = await Room.create({
      name: name.trim(),
      owner: req.user._id,
      roomCode,
      members: [{ user: req.user._id, role: 'edit' }],
    });

    await room.populate([
      { path: 'owner', select: 'name email' },
      { path: 'members.user', select: 'name email' },
    ]);

    return res.status(201).json({
      room: serializeRoom(room, req.user._id, 0),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/rooms
 * Lists all boards the authenticated user owns or has joined.
 */
async function getMyRooms(req, res, next) {
  try {
    const rooms = await Room.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    })
      .populate('owner', 'name email')
      .populate('members.user', 'name email')
      .sort({ updatedAt: -1 });

    const serialized = rooms.map((room) => serializeRoom(room, req.user._id));
    return res.status(200).json({ rooms: serialized });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/rooms/join
 * Joins a board by 6-character roomCode with default role "edit".
 */
async function joinRoom(req, res, next) {
  try {
    const rawCode = req.body.roomCode;
    if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
      return res.status(400).json({ message: 'Room code is required' });
    }

    const roomCode = rawCode.trim().toUpperCase();
    // Atomically add member only if not already owner or member (prevents duplicate pushes on concurrent joins)
    let room = await Room.findOneAndUpdate(
      {
        roomCode,
        owner: { $ne: req.user._id },
        'members.user': { $ne: req.user._id },
      },
      {
        $push: { members: { user: req.user._id, role: 'edit' } },
      },
      { new: true }
    );

    if (!room) {
      room = await Room.findOne({ roomCode });
      if (!room) {
        return res.status(404).json({ message: 'No board found with that room code' });
      }
    }

    await room.populate([
      { path: 'owner', select: 'name email' },
      { path: 'members.user', select: 'name email' },
    ]);

    const elementCount = await BoardElement.countDocuments({
      room: room._id,
      deleted: false,
    });

    return res.status(200).json({
      room: serializeRoom(room, req.user._id, elementCount),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/rooms/:id
 * Returns room details, member list, and active element count (members only).
 */
async function getRoomById(req, res, next) {
  try {
    const room = req.room;
    await room.populate([
      { path: 'owner', select: 'name email' },
      { path: 'members.user', select: 'name email' },
    ]);

    const elementCount = await BoardElement.countDocuments({
      room: room._id,
      deleted: false,
    });

    return res.status(200).json({
      room: serializeRoom(room, req.user._id, elementCount),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/rooms/:id
 * Renames the board (owner only).
 */
async function updateRoom(req, res, next) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Board name cannot be empty' });
    }

    const room = req.room;
    room.name = name.trim();
    await room.save();

    await room.populate([
      { path: 'owner', select: 'name email' },
      { path: 'members.user', select: 'name email' },
    ]);

    const elementCount = await BoardElement.countDocuments({
      room: room._id,
      deleted: false,
    });
    const serialized = serializeRoom(room, req.user._id, elementCount);

    // Notify connected room participants about the board rename
    const io = req.app.get('io');
    if (io) {
      io.to(room._id.toString()).emit('room-updated', { name: room.name });
    }

    return res.status(200).json({ room: serialized });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/rooms/:id/members/:userId
 * Changes a member's role between "edit" and "view" (owner only).
 */
async function updateMemberRole(req, res, next) {
  try {
    const { role } = req.body;
    const targetUserId = req.params.userId;

    if (!['edit', 'view'].includes(role)) {
      return res.status(400).json({ message: 'Role must be either "edit" or "view"' });
    }

    const room = req.room;
    if (extractId(room.owner) === targetUserId) {
      return res.status(400).json({ message: 'Cannot change the board owner role' });
    }

    const member = room.members.find((m) => extractId(m.user) === targetUserId);
    if (!member) {
      return res.status(404).json({ message: 'User is not a member of this board' });
    }

    member.role = role;
    await room.save();

    await room.populate([
      { path: 'owner', select: 'name email' },
      { path: 'members.user', select: 'name email' },
    ]);

    const elementCount = await BoardElement.countDocuments({
      room: room._id,
      deleted: false,
    });
    const serialized = serializeRoom(room, req.user._id, elementCount);

    // Broadcast live role change so Socket.IO & UI reflect the new permission immediately
    const io = req.app.get('io');
    if (io) {
      io.to(room._id.toString()).emit('role-updated', {
        userId: targetUserId,
        role,
        participants: serialized.participants,
      });
    }

    return res.status(200).json({ room: serialized });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createRoom,
  getMyRooms,
  joinRoom,
  getRoomById,
  updateRoom,
  updateMemberRole,
};

