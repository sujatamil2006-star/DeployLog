const express = require('express');
const authController = require('./auth.controller');
const { updateUserRoleValidation } = require('./auth.validation');
const validateRequest = require('../../middleware/validateRequest');
const { protect, authorize } = require('../../middleware/authMiddleware');

const router = express.Router();

// All user management routes require an authenticated ADMIN
router.use(protect, authorize('ADMIN'));

router.get('/', authController.getUsers);
router.put('/:id/role', updateUserRoleValidation, validateRequest, authController.updateUserRole);

module.exports = router;
