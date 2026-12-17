const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireRoomRole } = require('../middleware/roleMiddleware');
const {
  getBoardElements,
  addFavourite,
  removeFavourite,
} = require('../controllers/boardController');

const router = express.Router();

router.get('/:roomId/elements', protect, requireRoomRole('view'), getBoardElements);
router.put('/:id/favourite', protect, requireRoomRole('view'), addFavourite);
router.delete('/:id/favourite', protect, requireRoomRole('view'), removeFavourite);

module.exports = router;

