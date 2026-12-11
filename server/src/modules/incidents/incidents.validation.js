const { body, param } = require('express-validator');
const { INCIDENT_SEVERITIES, INCIDENT_STATUSES } = require('./incident.model');

const incidentIdParamValidation = [
  param('id').isMongoId().withMessage('Invalid incident ID format'),
];

const createIncidentValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Incident title is required')
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Incident description is required')
    .isLength({ max: 2000 })
    .withMessage('Incident description cannot exceed 2000 characters'),
  body('service')
    .trim()
    .notEmpty()
    .withMessage('Related service is required')
    .isMongoId()
    .withMessage('Invalid service ID format'),
  body('deployment')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid deployment ID format'),
  body('severity')
    .optional()
    .trim()
    .isIn(INCIDENT_SEVERITIES)
    .withMessage('Severity must be LOW, MEDIUM, HIGH, or CRITICAL'),
  body('assignee')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid assignee user ID format'),
];

const updateIncidentValidation = [
  ...incidentIdParamValidation,
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Incident title cannot be empty')
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters'),
  body('description')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Incident description cannot be empty')
    .isLength({ max: 2000 })
    .withMessage('Incident description cannot exceed 2000 characters'),
  body('severity')
    .optional()
    .trim()
    .isIn(INCIDENT_SEVERITIES)
    .withMessage('Severity must be LOW, MEDIUM, HIGH, or CRITICAL'),
  body('status')
    .optional()
    .trim()
    .isIn(INCIDENT_STATUSES)
    .withMessage('Status must be OPEN, INVESTIGATING, or RESOLVED'),
  body('assignee')
    .optional({ nullable: true })
    .custom((value) => {
      if (value === null || value === '') return true;
      if (!/^[a-f\d]{24}$/i.test(String(value))) {
        throw new Error('Invalid assignee user ID format');
      }
      return true;
    }),
  body('deployment')
    .optional({ nullable: true })
    .custom((value) => {
      if (value === null || value === '') return true;
      if (!/^[a-f\d]{24}$/i.test(String(value))) {
        throw new Error('Invalid deployment ID format');
      }
      return true;
    }),
];

const resolveIncidentValidation = [
  ...incidentIdParamValidation,
  body('resolutionSummary')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Resolution summary cannot exceed 1000 characters'),
];

const addTimelineNoteValidation = [
  ...incidentIdParamValidation,
  body('note')
    .trim()
    .notEmpty()
    .withMessage('Investigation note is required')
    .isLength({ max: 1500 })
    .withMessage('Investigation note cannot exceed 1500 characters'),
];

module.exports = {
  incidentIdParamValidation,
  createIncidentValidation,
  updateIncidentValidation,
  resolveIncidentValidation,
  addTimelineNoteValidation,
};
