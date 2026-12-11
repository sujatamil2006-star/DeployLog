const ApiError = require('../../utils/ApiError');
const { Deployment } = require('./deployment.model');
const { Service } = require('../services/service.model');
const { Incident } = require('../incidents/incident.model');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Computes the next service health status based on explicit transition rules.
 * A SUCCESS deployment never automatically restores a degraded service to healthy.
 */
function computeNextServiceHealth(service, outcome) {
  const current = service.healthStatus;

  if (outcome === 'FAILED') {
    if (service.environment === 'production') {
      return {
        nextHealth: 'critical',
        rule: 'Production deployment failure escalates service health to critical.',
      };
    }
    if (current === 'healthy') {
      return {
        nextHealth: 'warning',
        rule: 'Non-production deployment failure degrades healthy service to warning.',
      };
    }
    if (current === 'warning') {
      return {
        nextHealth: 'critical',
        rule: 'Repeated failure on a warning service escalates health to critical.',
      };
    }
    return {
      nextHealth: 'critical',
      rule: 'Service remains critical following deployment failure.',
    };
  }

  if (outcome === 'ROLLED_BACK') {
    if (current === 'healthy') {
      return {
        nextHealth: 'warning',
        rule: 'Rollback on a healthy service transitions health to warning for verification.',
      };
    }
    return {
      nextHealth: current,
      rule: `Service remains ${current} following rollback.`,
    };
  }

  // SUCCESS never auto-heals warning/critical services
  return {
    nextHealth: current,
    rule:
      current === 'healthy'
        ? 'Service remains healthy after successful deployment.'
        : `Service remains ${current}; manual verification or incident resolution is required to restore healthy status.`,
  };
}

/**
 * Lists deployments with filtering, version search, sorting, and pagination.
 */
async function listDeployments({
  page = 1,
  limit = 20,
  service = '',
  environment = '',
  outcome = '',
  search = '',
  sortOrder = 'desc',
} = {}) {
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const query = {};

  if (service) {
    query.service = service;
  }

  if (environment) {
    query.environment = environment;
  }

  if (outcome) {
    query.outcome = outcome;
  }

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ version: safeRegex }, { commitId: safeRegex }];
  }

  const safeOrder = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Deployment.find(query)
      .sort({ deployedAt: safeOrder })
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit)
      .populate('service', 'name environment healthStatus ownerTeam isActive')
      .populate('deployedBy', 'name email role'),
    Deployment.countDocuments(query),
  ]);

  return {
    items,
    meta: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages: Math.ceil(total / parsedLimit) || 1,
    },
  };
}

/**
 * Records a new deployment, validates referenced active service, and applies health transitions.
 */
async function createDeployment(payload, userId) {
  const service = await Service.findById(payload.service);
  if (!service) {
    throw new ApiError(404, 'Referenced service not found.');
  }

  if (!service.isActive) {
    throw new ApiError(400, 'Cannot record a deployment for a deactivated service.');
  }

  const targetEnvironment = payload.environment || service.environment;
  if (targetEnvironment !== service.environment) {
    throw new ApiError(
      400,
      `Deployment environment (${targetEnvironment}) must match service environment (${service.environment}).`
    );
  }

  const deployment = await Deployment.create({
    service: service._id,
    version: payload.version.trim(),
    commitId: (payload.commitId || '').trim(),
    environment: targetEnvironment,
    deployedBy: userId,
    outcome: payload.outcome,
    notes: (payload.notes || '').trim(),
    failureReason: payload.outcome === 'FAILED' ? (payload.failureReason || '').trim() : '',
    deployedAt: new Date(),
  });

  const previousHealth = service.healthStatus;
  const { nextHealth, rule } = computeNextServiceHealth(service, payload.outcome);
  const changed = nextHealth !== previousHealth;

  if (changed) {
    service.healthStatus = nextHealth;
    await service.save();
  }

  const populated = await Deployment.findById(deployment._id)
    .populate('service', 'name environment healthStatus ownerTeam isActive')
    .populate('deployedBy', 'name email role');

  const response = {
    deployment: populated || deployment,
    healthTransition: {
      previous: previousHealth,
      current: nextHealth,
      changed,
      rule,
    },
  };

  if (payload.outcome === 'FAILED') {
    response.failureWarning = {
      message: `Deployment ${deployment.version} failed for service "${service.name}" (${service.environment}). Service health is now ${nextHealth}.`,
      affectedServiceId: service._id.toString(),
      affectedServiceName: service.name,
      healthStatus: nextHealth,
      suggestCreateIncident: true,
    };
  }

  return response;
}

/**
 * Fetches deployment details along with any incidents linked to this deployment.
 */
async function getDeploymentById(deploymentId) {
  const deployment = await Deployment.findById(deploymentId)
    .populate('service', 'name environment healthStatus ownerTeam isActive')
    .populate('deployedBy', 'name email role');

  if (!deployment) {
    throw new ApiError(404, 'Deployment not found.');
  }

  const linkedIncidents = await Incident.find({ deployment: deployment._id })
    .sort({ openedAt: -1 })
    .populate('reporter', 'name email')
    .populate('assignee', 'name email');

  return {
    deployment,
    linkedIncidents,
  };
}

module.exports = {
  computeNextServiceHealth,
  listDeployments,
  createDeployment,
  getDeploymentById,
};
