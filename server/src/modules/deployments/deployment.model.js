const mongoose = require('mongoose');
const { SERVICE_ENVIRONMENTS } = require('../services/service.model');

const DEPLOYMENT_OUTCOMES = ['SUCCESS', 'FAILED', 'ROLLED_BACK'];

const deploymentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Service reference is required'],
    },
    version: {
      type: String,
      required: [true, 'Version number is required'],
      trim: true,
      maxlength: [60, 'Version number cannot exceed 60 characters'],
    },
    commitId: {
      type: String,
      trim: true,
      maxlength: [64, 'Commit ID cannot exceed 64 characters'],
      default: '',
    },
    environment: {
      type: String,
      required: [true, 'Environment is required'],
      enum: {
        values: SERVICE_ENVIRONMENTS,
        message: 'Environment must be development, staging, or production',
      },
    },
    deployedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Deployer reference is required'],
    },
    outcome: {
      type: String,
      required: [true, 'Deployment outcome is required'],
      enum: {
        values: DEPLOYMENT_OUTCOMES,
        message: 'Outcome must be SUCCESS, FAILED, or ROLLED_BACK',
      },
    },
    deployedAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Deployment notes cannot exceed 1000 characters'],
      default: '',
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: [1000, 'Failure reason cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

deploymentSchema.pre('validate', function validateFailureReason() {
  if (this.outcome === 'FAILED' && (!this.failureReason || !this.failureReason.trim())) {
    this.invalidate('failureReason', 'Failure reason is required when deployment outcome is FAILED');
  }
});

deploymentSchema.index({ service: 1, deployedAt: -1 });
deploymentSchema.index({ environment: 1, outcome: 1 });
deploymentSchema.index({ deployedAt: -1 });

const Deployment = mongoose.model('Deployment', deploymentSchema);

module.exports = {
  Deployment,
  DEPLOYMENT_OUTCOMES,
};
