const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles, requireAssignedDepartment } = require('../middleware/roleMiddleware');

const router = express.Router();

router.get('/student', protect, authorizeRoles('Student'), requireAssignedDepartment, dashboardController.getStudentDashboard);
router.get('/faculty', protect, authorizeRoles('Faculty'), requireAssignedDepartment, dashboardController.getFacultyDashboard);
router.get('/hod', protect, authorizeRoles('HOD'), requireAssignedDepartment, dashboardController.getHodDashboard);
router.get('/director', protect, authorizeRoles('Director'), dashboardController.getDirectorDashboard);

module.exports = router;
