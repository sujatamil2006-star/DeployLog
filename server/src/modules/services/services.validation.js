const { body, param } = require('express-validator');
const {
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
} = require('./service.model');

const createServiceValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Service name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Service name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('environment')
    .trim()
    .notEmpty()
    .withMessage('Environment is required')
    .isIn(SERVICE_ENVIRONMENTS)
    .withMessage('Environment must be development, staging, or production'),
  body('healthStatus')
    .optional()
    .trim()
    .isIn(SERVICE_HEALTH_STATUSES)
    .withMessage('Health status must be healthy, warning, or critical'),
  body('ownerTeam')
    .trim()
    .notEmpty()
    .withMessage('Owner/team is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Owner/team must be between 2 and 100 characters'),
];

const updateServiceValidation = [
  param('id').isMongoId().withMessage('Invalid service ID format'),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Service name cannot be empty')
    .isLength({ min: 2, max: 100 })
    .withMessage('Service name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('environment')
    .optional()
    .trim()
    .isIn(SERVICE_ENVIRONMENTS)
    .withMessage('Environment must be development, staging, or production'),
  body('healthStatus')
    .optional()
    .trim()
    .isIn(SERVICE_HEALTH_STATUSES)
    .withMessage('Health status must be healthy, warning, or critical'),
  body('ownerTeam')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Owner/team cannot be empty')
    .isLength({ min: 2, max: 100 })
    .withMessage('Owner/team must be between 2 and 100 characters'),
];

const serviceIdParamValidation = [
  param('id').isMongoId().withMessage('Invalid service ID format'),
];

module.exports = {
  createServiceValidation,
  updateServiceValidation,
  serviceIdParamValidation,
};
