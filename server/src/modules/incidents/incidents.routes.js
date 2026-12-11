const express = require('express');
const incidentsController = require('./incidents.controller');
const {
  incidentIdParamValidation,
  createIncidentValidation,
  updateIncidentValidation,
  resolveIncidentValidation,
  addTimelineNoteValidation,
} = require('./incidents.validation');
const validateRequest = require('../../middleware/validateRequest');
const { protect } = require('../../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', incidentsController.getIncidents);
router.post('/', createIncidentValidation, validateRequest, incidentsController.createIncident);
router.get('/:id', incidentIdParamValidation, validateRequest, incidentsController.getIncidentById);
router.put('/:id', updateIncidentValidation, validateRequest, incidentsController.updateIncident);
router.put(
  '/:id/resolve',
  resolveIncidentValidation,
  validateRequest,
  incidentsController.resolveIncident
);
router.get(
  '/:id/timeline',
  incidentIdParamValidation,
  validateRequest,
  incidentsController.getTimeline
);
router.post(
  '/:id/timeline',
  addTimelineNoteValidation,
  validateRequest,
  incidentsController.addTimelineNote
);

module.exports = router;
