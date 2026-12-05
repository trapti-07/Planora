const express = require('express');
const adminController = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect, authorizeRoles('Admin'));

router.get('/overview', adminController.getAdminOverview);
router.get('/users', adminController.getUsers);
router.post('/users', adminController.createUserByAdmin);
router.patch('/users/:id', adminController.updateUserByAdmin);
router.get('/audit-logs', adminController.getAuditLogs);

module.exports = router;
