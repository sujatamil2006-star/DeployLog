const { body, param } = require('express-validator');
const { USER_ROLES } = require('./user.model');

const registerValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters'),
];

const loginValidation = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const updateUserRoleValidation = [
  param('id').isMongoId().withMessage('Invalid user ID format'),
  body('role')
    .trim()
    .notEmpty()
    .withMessage('Role is required')
    .isIn(USER_ROLES)
    .withMessage('Role must be ADMIN or ENGINEER'),
];

module.exports = {
  registerValidation,
  loginValidation,
  updateUserRoleValidation,
};
