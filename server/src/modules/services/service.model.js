const mongoose = require('mongoose');

const SERVICE_ENVIRONMENTS = ['development', 'staging', 'production'];
const SERVICE_HEALTH_STATUSES = ['healthy', 'warning', 'critical'];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    normalizedName: {
      type: String,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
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
    healthStatus: {
      type: String,
      enum: {
        values: SERVICE_HEALTH_STATUSES,
        message: 'Health status must be healthy, warning, or critical',
      },
      default: 'healthy',
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner/team is required'],
      trim: true,
      maxlength: [100, 'Owner/team cannot exceed 100 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Keep normalizedName synchronized for case-insensitive uniqueness per active environment
serviceSchema.pre('validate', function syncNormalizedName() {
  if (typeof this.name === 'string') {
    this.normalizedName = this.name.trim().toLowerCase();
  }
});

// Prevent duplicate active service names within the same environment
serviceSchema.index(
  { normalizedName: 1, environment: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  }
);

serviceSchema.index({ environment: 1, healthStatus: 1, isActive: 1 });

const Service = mongoose.model('Service', serviceSchema);

module.exports = {
  Service,
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
};
