const mongoose = require('mongoose');

const boardElementSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    elementId: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['stroke', 'rect', 'circle', 'line', 'text', 'note', 'frame'],
      required: true,
    },
    // Stores world-coordinate geometry, color, size, text, creatorName, etc.
    data: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Soft-delete flag supports synchronized eraser and per-user undo/redo
    deleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure each elementId is unique within a room for fast idempotent upserts
boardElementSchema.index({ room: 1, elementId: 1 }, { unique: true });

module.exports = mongoose.model('BoardElement', boardElementSchema);

