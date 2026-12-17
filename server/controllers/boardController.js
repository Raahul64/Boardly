const BoardElement = require('../models/BoardElement');
const User = require('../models/User');

/**
 * GET /api/boards/:roomId/elements
 * Returns all non-deleted elements for a board in creation order.
 */
async function getBoardElements(req, res, next) {
  try {
    const { roomId } = req.params;
    const elements = await BoardElement.find({
      room: roomId,
      deleted: false,
    })
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json({
      elements,
      role: req.roomRole,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/boards/:id/favourite
 * Marks a board as favourite for the authenticated user (idempotent, no socket broadcast).
 */
async function addFavourite(req, res, next) {
  try {
    const boardId = req.room._id;
    await User.updateOne(
      { _id: req.user._id },
      { $addToSet: { favouriteBoards: boardId } }
    );

    return res.status(200).json({
      boardId: boardId.toString(),
      isFavourite: true,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/boards/:id/favourite
 * Removes a board from the authenticated user's favourites (idempotent, no socket broadcast).
 */
async function removeFavourite(req, res, next) {
  try {
    const boardId = req.room._id;
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { favouriteBoards: boardId } }
    );

    return res.status(200).json({
      boardId: boardId.toString(),
      isFavourite: false,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getBoardElements, addFavourite, removeFavourite };

