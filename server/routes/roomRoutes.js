const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireRoomRole } = require('../middleware/roleMiddleware');
const {
  createRoom,
  getMyRooms,
  joinRoom,
  getRoomById,
  updateRoom,
  updateMemberRole,
} = require('../controllers/roomController');

const router = express.Router();

router.use(protect);

router.post('/', createRoom);
router.get('/', getMyRooms);
router.post('/join', joinRoom);
router.get('/:id', requireRoomRole('view'), getRoomById);
router.patch('/:id', requireRoomRole('owner'), updateRoom);
router.patch('/:id/members/:userId', requireRoomRole('owner'), updateMemberRole);

module.exports = router;

