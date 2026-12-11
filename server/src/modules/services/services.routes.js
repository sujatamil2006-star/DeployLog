const express = require('express');
const servicesController = require('./services.controller');
const {
  createServiceValidation,
  updateServiceValidation,
  serviceIdParamValidation,
} = require('./services.validation');
const validateRequest = require('../../middleware/validateRequest');
const { protect, authorize } = require('../../middleware/authMiddleware');

const router = express.Router();

// All service routes require authentication
router.use(protect);

router.get('/', servicesController.getServices);
router.get('/:id', serviceIdParamValidation, validateRequest, servicesController.getServiceById);

// Only ADMINs can create, edit, or deactivate services
router.post(
  '/',
  authorize('ADMIN'),
  createServiceValidation,
  validateRequest,
  servicesController.createService
);
router.put(
  '/:id',
  authorize('ADMIN'),
  updateServiceValidation,
  validateRequest,
  servicesController.updateService
);
router.delete(
  '/:id',
  authorize('ADMIN'),
  serviceIdParamValidation,
  validateRequest,
  servicesController.deactivateService
);

module.exports = router;
