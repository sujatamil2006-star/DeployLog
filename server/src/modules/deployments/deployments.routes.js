const express = require('express');
const deploymentsController = require('./deployments.controller');
const {
  createDeploymentValidation,
  deploymentIdParamValidation,
} = require('./deployments.validation');
const validateRequest = require('../../middleware/validateRequest');
const { protect } = require('../../middleware/authMiddleware');

const router = express.Router();

// Both ADMIN and ENGINEER users can view and record deployments
router.use(protect);

router.get('/', deploymentsController.getDeployments);
router.post(
  '/',
  createDeploymentValidation,
  validateRequest,
  deploymentsController.createDeployment
);
router.get(
  '/:id',
  deploymentIdParamValidation,
  validateRequest,
  deploymentsController.getDeploymentById
);

module.exports = router;
