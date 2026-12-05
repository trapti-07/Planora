const express = require('express');
const registrationController = require('../controllers/registrationController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles, requireAssignedDepartment } = require('../middleware/roleMiddleware');

const router = express.Router();

router.get('/my', protect, authorizeRoles('Student'), registrationController.getMyRegistrations);
router.get(
  '/department',
  protect,
  authorizeRoles('Faculty', 'HOD'),
  requireAssignedDepartment,
  registrationController.getDepartmentRegistrations
);
router.get('/', protect, authorizeRoles('Director', 'Admin'), registrationController.getAllRegistrations);

module.exports = router;
