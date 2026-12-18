const Room = require('../models/Room');
const BoardElement = require('../models/BoardElement');
const { getUserRoomRole } = require('../middleware/roleMiddleware');

// Cursor colour palette rotated per participant in a room
const USER_COLORS = [
  '#FF6B6B',
  '#7C5CFF',
  '#22C55E',
  '#F59E0B',
  '#0EA5E9',
  '#EC4899',
];

// roomId -> Map<socketId, { userId, name, color, role }>
const roomPresence = new Map();

// roomId -> { presenterId, currentFrameIndex, frameIds[] } | null
const presentationState = new Map();

// Debounce timers for batched element-update DB writes: key = `${roomId}:${elementId}`
const pendingUpdates = new Map();

function getPresenceList(roomId) {
  const roomMap = roomPresence.get(roomId);
  if (!roomMap) return [];

  // Deduplicate by userId so multiple tabs for one user appear cleanly
  const uniqueUsers = new Map();
  for (const entry of roomMap.values()) {
    uniqueUsers.set(entry.userId, entry);
  }
  return Array.from(uniqueUsers.values());
}

function assignUserColor(roomId, userId) {
  const roomMap = roomPresence.get(roomId);
  if (roomMap) {
    for (const entry of roomMap.values()) {
      if (entry.userId === userId) return entry.color;
    }
  }
  const index = roomMap ? roomMap.size : 0;
  return USER_COLORS[index % USER_COLORS.length];
}

/**
 * Server-side permission enforcement for write events.
 * Always verifies membership and current role in MongoDB so role downgrades apply immediately.
 */
async function ensureCanEdit(socket) {
  const roomId = socket.data.roomId;
  if (!roomId) {
    socket.emit('error-message', { message: 'You must join a board room first' });
    return null;
  }

  const room = await Room.findById(roomId).select('owner members');
  if (!room) {
    socket.emit('error-message', { message: 'Board no longer exists' });
    return null;
  }

  const role = getUserRoomRole(room, socket.user._id);
  socket.data.role = role;

  if (!role || role === 'view') {
    socket.emit('error-message', {
      message: 'View-only participants cannot edit this board',
    });
    return null;
  }

  return roomId;
}

function scheduleElementPersist(roomId, elementId, data) {
  const key = `${roomId}:${elementId}`;
  const existing = pendingUpdates.get(key);
  if (existing) {
    clearTimeout(existing.timer);
  }

  const timer = setTimeout(async () => {
    pendingUpdates.delete(key);
    try {
      await BoardElement.findOneAndUpdate(
        { room: roomId, elementId },
        { $set: { data } },
        { new: true }
      );
      await Room.findByIdAndUpdate(roomId, { $set: { updatedAt: new Date() } });
    } catch (error) {
      console.error('Failed to persist debounced element update:', error.message);
    }
  }, 120);

  pendingUpdates.set(key, { timer, roomId, elementId, data });
}

async function flushElementPersist(roomId, elementId, data) {
  const key = `${roomId}:${elementId}`;
  const existing = pendingUpdates.get(key);
  if (existing) {
    clearTimeout(existing.timer);
    pendingUpdates.delete(key);
  }

  await BoardElement.findOneAndUpdate(
    { room: roomId, elementId },
    { $set: { data } },
    { new: true }
  );
  await Room.findByIdAndUpdate(roomId, { $set: { updatedAt: new Date() } });
}

function removeFromCurrentRoom(io, socket) {
  const roomId = socket.data.roomId;
  if (!roomId) return;

  const roomMap = roomPresence.get(roomId);
  if (roomMap) {
    const leavingUser = roomMap.get(socket.id);
    roomMap.delete(socket.id);
    if (roomMap.size === 0) {
      roomPresence.delete(roomId);
    }
    if (leavingUser) {
      socket.to(roomId).emit('user-left', {
        userId: leavingUser.userId,
        name: leavingUser.name,
      });
    }
    io.to(roomId).emit('presence-list', getPresenceList(roomId));
  }

  socket.leave(roomId);
  socket.data.roomId = null;
  socket.data.role = null;
}

function registerRoomHandlers(io, socket) {
  const userId = socket.user._id.toString();

  socket.on('join-room', async ({ roomId }) => {
    try {
      if (!roomId) {
        socket.emit('error-message', { message: 'Room ID is required' });
        return;
      }

      const room = await Room.findById(roomId);
      if (!room) {
        socket.emit('error-message', { message: 'Board not found' });
        return;
      }

      const role = getUserRoomRole(room, socket.user._id);
      if (!role) {
        socket.emit('error-message', { message: 'Access denied to this board' });
        return;
      }

      // Cleanly leave any prior room on this socket
      if (socket.data.roomId && socket.data.roomId !== roomId) {
        removeFromCurrentRoom(io, socket);
      }

      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.role = role;

      if (!roomPresence.has(roomId)) {
        roomPresence.set(roomId, new Map());
      }
      const color = assignUserColor(roomId, userId);
      const userEntry = {
        userId,
        name: socket.user.name,
        color,
        role,
      };
      roomPresence.get(roomId).set(socket.id, userEntry);

      // Send persisted board elements to the joining client
      const elements = await BoardElement.find({
        room: roomId,
        deleted: false,
      })
        .sort({ createdAt: 1 })
        .lean();

      socket.emit('board-state', {
        roomId,
        role,
        elements,
      });

      // Notify room of updated presence
      socket.to(roomId).emit('user-joined', userEntry);
      io.to(roomId).emit('presence-list', getPresenceList(roomId));
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to join board room' });
    }
  });

  // Live stroke segments are broadcast immediately without writing per-point to MongoDB
  socket.on('draw-stroke', async (payload) => {
    try {
      const roomId = socket.data.roomId;
      if (!roomId) return;

      // Fast role check for high-frequency segments (DB-verified on final element-add)
      if (!socket.data.role || socket.data.role === 'view') {
        const room = await Room.findById(roomId).select('owner members');
        const currentRole = getUserRoomRole(room, socket.user._id);
        socket.data.role = currentRole;
        if (!currentRole || currentRole === 'view') {
          socket.emit('error-message', {
            message: 'View-only participants cannot draw on this board',
          });
          return;
        }
      }

      socket.to(roomId).emit('draw-stroke', {
        ...payload,
        userId,
      });
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to broadcast stroke' });
    }
  });

  // Finalize and persist one element document in MongoDB
  socket.on('element-add', async (payload) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId) return;

      const { elementId, type, data } = payload || {};
      if (!elementId || !type || !data) {
        socket.emit('error-message', { message: 'Invalid element payload' });
        return;
      }

      const saved = await BoardElement.findOneAndUpdate(
        { room: roomId, elementId },
        {
          $set: {
            room: roomId,
            elementId,
            type,
            data,
            createdBy: socket.user._id,
            deleted: false,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();

      await Room.findByIdAndUpdate(roomId, { $set: { updatedAt: new Date() } });

      socket.to(roomId).emit('element-added', saved);
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to save board element' });
    }
  });

  // Update element geometry/text/colour; debounces DB writes during drags unless final=true
  socket.on('element-update', async (payload) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId) return;

      const { elementId, data, final } = payload || {};
      if (!elementId || !data) {
        socket.emit('error-message', { message: 'Invalid element update payload' });
        return;
      }

      socket.to(roomId).emit('element-updated', { elementId, data });

      if (final) {
        await flushElementPersist(roomId, elementId, data);
      } else {
        scheduleElementPersist(roomId, elementId, data);
      }
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to update board element' });
    }
  });

  // Soft-delete an element (used by eraser and Delete key)
  socket.on('element-delete', async ({ elementId }) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId) return;

      if (!elementId) return;

      await BoardElement.findOneAndUpdate(
        { room: roomId, elementId },
        { $set: { deleted: true } }
      );
      await Room.findByIdAndUpdate(roomId, { $set: { updatedAt: new Date() } });

      socket.to(roomId).emit('element-deleted', { elementId });
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to delete board element' });
    }
  });

  // Per-user undo synced to room
  socket.on('undo', async (action) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId || !action) return;

      const { op, elementId, prevData } = action;
      if (!elementId) return;

      if (op === 'add') {
        const element = await BoardElement.findOne({ room: roomId, elementId });
        if (!element || element.createdBy.toString() !== userId) return;
        element.deleted = true;
        await element.save();
        socket.to(roomId).emit('element-deleted', { elementId });
      } else if (op === 'delete') {
        const element = await BoardElement.findOneAndUpdate(
          { room: roomId, elementId },
          { $set: { deleted: false } },
          { new: true }
        ).lean();
        if (element) {
          socket.to(roomId).emit('element-added', element);
        }
      } else if (op === 'update' && prevData) {
        await flushElementPersist(roomId, elementId, prevData);
        socket.to(roomId).emit('element-updated', { elementId, data: prevData });
      }
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to undo action' });
    }
  });

  // Per-user redo synced to room
  socket.on('redo', async (action) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId || !action) return;

      const { op, elementId, nextData } = action;
      if (!elementId) return;

      if (op === 'add') {
        const element = await BoardElement.findOne({ room: roomId, elementId });
        if (!element || element.createdBy.toString() !== userId) return;
        element.deleted = false;
        await element.save();
        socket.to(roomId).emit('element-added', element.toObject());
      } else if (op === 'delete') {
        await BoardElement.findOneAndUpdate(
          { room: roomId, elementId },
          { $set: { deleted: true } }
        );
        socket.to(roomId).emit('element-deleted', { elementId });
      } else if (op === 'update' && nextData) {
        await flushElementPersist(roomId, elementId, nextData);
        socket.to(roomId).emit('element-updated', { elementId, data: nextData });
      }
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to redo action' });
    }
  });

  // Broadcast live pointer coordinates (client throttles to ~40ms)
  socket.on('cursor-move', ({ x, y }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const roomMap = roomPresence.get(roomId);
    const entry = roomMap?.get(socket.id);
    const color = entry?.color || USER_COLORS[0];

    socket.to(roomId).emit('cursor-moved', {
      userId,
      name: socket.user.name,
      color,
      x,
      y,
    });
  });

  // --- Presentation Mode ---

  // Owner starts a presentation; broadcasts state to room
  socket.on('presentation-start', async ({ frameIds }) => {
    try {
      const roomId = await ensureCanEdit(socket);
      if (!roomId) return;

      // Only owner can drive a presentation
      const room = await Room.findById(roomId).select('owner');
      if (!room || room.owner.toString() !== userId) {
        socket.emit('error-message', { message: 'Only the board owner can start a presentation' });
        return;
      }

      if (!Array.isArray(frameIds) || frameIds.length === 0) {
        socket.emit('error-message', { message: 'Add at least one frame to start a presentation' });
        return;
      }

      const state = { presenterId: userId, presenterName: socket.user.name, currentFrameIndex: 0, frameIds };
      presentationState.set(roomId, state);

      io.to(roomId).emit('presentation-state', { active: true, ...state });
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to start presentation' });
    }
  });

  // Owner navigates to a specific frame index
  socket.on('presentation-navigate', async ({ frameIndex }) => {
    try {
      const roomId = socket.data.roomId;
      if (!roomId) return;

      const state = presentationState.get(roomId);
      if (!state || state.presenterId !== userId) return;

      const clamped = Math.max(0, Math.min(state.frameIds.length - 1, frameIndex));
      state.currentFrameIndex = clamped;

      io.to(roomId).emit('presentation-state', { active: true, ...state });
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to navigate presentation' });
    }
  });

  // Owner ends the presentation
  socket.on('presentation-end', async () => {
    try {
      const roomId = socket.data.roomId;
      if (!roomId) return;

      const state = presentationState.get(roomId);
      if (!state || state.presenterId !== userId) return;

      presentationState.delete(roomId);
      io.to(roomId).emit('presentation-state', { active: false });
    } catch (error) {
      socket.emit('error-message', { message: 'Failed to end presentation' });
    }
  });

  socket.on('disconnect', () => {
    // If the presenter disconnects, end the presentation automatically
    const roomId = socket.data.roomId;
    if (roomId) {
      const state = presentationState.get(roomId);
      if (state && state.presenterId === userId) {
        presentationState.delete(roomId);
        io.to(roomId).emit('presentation-state', { active: false });
      }
    }
    removeFromCurrentRoom(io, socket);
  });
}

module.exports = { registerRoomHandlers };

