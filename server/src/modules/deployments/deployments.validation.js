const { body, param } = require('express-validator');
const { DEPLOYMENT_OUTCOMES } = require('./deployment.model');
const { SERVICE_ENVIRONMENTS } = require('../services/service.model');

const createDeploymentValidation = [
  body('service')
    .trim()
    .notEmpty()
    .withMessage('Service reference is required')
    .isMongoId()
    .withMessage('Invalid service ID format'),
  body('version')
    .trim()
    .notEmpty()
    .withMessage('Version number is required')
    .isLength({ min: 1, max: 60 })
    .withMessage('Version number cannot exceed 60 characters'),
  body('commitId')
    .optional()
    .trim()
    .isLength({ max: 64 })
    .withMessage('Commit ID cannot exceed 64 characters'),
  body('environment')
    .optional()
    .trim()
    .isIn(SERVICE_ENVIRONMENTS)
    .withMessage('Environment must be development, staging, or production'),
  body('outcome')
    .trim()
    .notEmpty()
    .withMessage('Deployment outcome is required')
    .isIn(DEPLOYMENT_OUTCOMES)
    .withMessage('Outcome must be SUCCESS, FAILED, or ROLLED_BACK'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Deployment notes cannot exceed 1000 characters'),
  body('failureReason')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Failure reason cannot exceed 1000 characters'),
  body('failureReason').custom((value, { req }) => {
    if (req.body.outcome === 'FAILED' && (!value || !value.trim())) {
      throw new Error('Failure reason is required when deployment outcome is FAILED');
    }
    return true;
  }),
];

const deploymentIdParamValidation = [
  param('id').isMongoId().withMessage('Invalid deployment ID format'),
];

module.exports = {
  createDeploymentValidation,
  deploymentIdParamValidation,
};
