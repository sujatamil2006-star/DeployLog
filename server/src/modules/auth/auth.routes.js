const express = require('express');
const authController = require('./auth.controller');
const { registerValidation, loginValidation } = require('./auth.validation');
const validateRequest = require('../../middleware/validateRequest');
const { protect } = require('../../middleware/authMiddleware');
const { authRateLimiter } = require('../../middleware/rateLimiter');

const router = express.Router();

router.post('/register', authRateLimiter, registerValidation, validateRequest, authController.register);
router.post('/login', authRateLimiter, loginValidation, validateRequest, authController.login);
router.get('/me', protect, authController.getMe);

module.exports = router;
