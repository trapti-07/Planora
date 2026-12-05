const express = require('express');
const eventController = require('../controllers/eventController');
const registrationController = require('../controllers/registrationController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles, requireAssignedDepartment } = require('../middleware/roleMiddleware');

const router = express.Router();

router.get('/:id/public-preview', eventController.getPublicEventPreview);
router.get('/', protect, eventController.getEvents);
router.get('/:id', protect, eventController.getEventById);
router.patch(
  '/:id/schedule',
  protect,
  authorizeRoles('HOD', 'Director', 'Admin'),
  requireAssignedDepartment,
  eventController.updateEventSchedule
);
router.post(
  '/:id/register',
  protect,
  authorizeRoles('Student'),
  requireAssignedDepartment,
  registrationController.registerForEvent
);

module.exports = router;
