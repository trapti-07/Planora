const express = require('express');
const proposalController = require('../controllers/proposalController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles, requireAssignedDepartment } = require('../middleware/roleMiddleware');

const router = express.Router();

router.post('/', protect, authorizeRoles('Student'), requireAssignedDepartment, proposalController.createProposal);
router.get('/my', protect, authorizeRoles('Student'), proposalController.getMyProposals);
router.get('/', protect, authorizeRoles('HOD', 'Director', 'Admin'), requireAssignedDepartment, proposalController.getProposals);
router.get('/:id', protect, authorizeRoles('Student', 'HOD', 'Director', 'Admin'), proposalController.getProposalById);
router.post('/:id/hod-review', protect, authorizeRoles('HOD'), requireAssignedDepartment, proposalController.hodReviewProposal);
router.post('/:id/director-review', protect, authorizeRoles('Director'), proposalController.directorReviewProposal);

module.exports = router;
