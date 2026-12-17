const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['edit', 'view'],
      default: 'edit',
    },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Board name is required'],
      trim: true,
      minlength: [1, 'Board name cannot be empty'],
      maxlength: [80, 'Board name cannot exceed 80 characters'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      minlength: 6,
      maxlength: 6,
      index: true,
    },
    members: {
      type: [memberSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Index members.user to speed up "rooms I own or joined" queries
roomSchema.index({ owner: 1 });
roomSchema.index({ 'members.user': 1 });

// Clean up any user favourite references if a room is deleted via findOneAndDelete
roomSchema.post('findOneAndDelete', async function cleanupFavourites(doc) {
  if (!doc) return;
  await mongoose.model('User').updateMany(
    { favouriteBoards: doc._id },
    { $pull: { favouriteBoards: doc._id } }
  );
});

module.exports = mongoose.model('Room', roomSchema);

