const mongoose = require('mongoose');

const INCIDENT_EVENT_TYPES = [
  'CREATED',
  'NOTE',
  'STATUS_CHANGE',
  'ASSIGNMENT',
  'SEVERITY_CHANGE',
  'RESOLVED',
];

const incidentEventSchema = new mongoose.Schema(
  {
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: [true, 'Incident reference is required'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      enum: {
        values: INCIDENT_EVENT_TYPES,
        message: 'Invalid incident event type',
      },
      default: 'NOTE',
    },
    note: {
      type: String,
      required: [true, 'Investigation note is required'],
      trim: true,
      maxlength: [1500, 'Investigation note cannot exceed 1500 characters'],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

incidentEventSchema.index({ incident: 1, timestamp: 1 });
incidentEventSchema.index({ timestamp: -1 });

const IncidentEvent = mongoose.model('IncidentEvent', incidentEventSchema);

module.exports = {
  IncidentEvent,
  INCIDENT_EVENT_TYPES,
};
