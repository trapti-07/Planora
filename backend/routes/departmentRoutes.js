const express = require('express');
const departmentController = require('../controllers/departmentController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.get('/', departmentController.getDepartments);
router.get(
  '/all',
  protect,
  authorizeRoles('Admin'),
  (req, res, next) => {
    req.query.includeInactive = 'true';
    next();
  },
  departmentController.getDepartments
);
router.post('/', protect, authorizeRoles('Admin'), departmentController.createDepartment);
router.put('/:id', protect, authorizeRoles('Admin'), departmentController.updateDepartment);

module.exports = router;
