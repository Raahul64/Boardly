const BoardElement = require('../models/BoardElement');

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

module.exports = { getBoardElements };

