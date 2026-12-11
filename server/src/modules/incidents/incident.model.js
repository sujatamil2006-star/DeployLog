const mongoose = require('mongoose');

const INCIDENT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const INCIDENT_STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED'];

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [150, 'Incident title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      maxlength: [2000, 'Incident description cannot exceed 2000 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Related service is required'],
    },
    deployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Severity must be LOW, MEDIUM, HIGH, or CRITICAL',
      },
      default: 'MEDIUM',
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: INCIDENT_STATUSES,
        message: 'Status must be OPEN, INVESTIGATING, or RESOLVED',
      },
      default: 'OPEN',
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
    },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    openedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionSummary: {
      type: String,
      trim: true,
      maxlength: [1000, 'Resolution summary cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.pre('validate', function syncResolutionDates() {
  if (this.status === 'RESOLVED' && !this.resolvedAt) {
    this.resolvedAt = new Date();
  }
  if (this.status !== 'RESOLVED' && this.resolvedAt) {
    this.resolvedAt = null;
  }
  if (this.resolvedAt && this.openedAt && this.resolvedAt < this.openedAt) {
    this.invalidate('resolvedAt', 'Resolved timestamp cannot be earlier than opened timestamp');
  }
});

incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ service: 1, openedAt: -1 });
incidentSchema.index({ assignee: 1, status: 1 });
incidentSchema.index({ openedAt: -1 });

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = {
  Incident,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
};
