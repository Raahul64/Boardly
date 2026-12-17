const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireRoomRole } = require('../middleware/roleMiddleware');
const { getBoardElements } = require('../controllers/boardController');

const router = express.Router();

router.get('/:roomId/elements', protect, requireRoomRole('view'), getBoardElements);

module.exports = router;

