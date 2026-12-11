const ApiError = require('../../utils/ApiError');
const { formatDurationHoursMinutes } = require('../../utils/duration');
const { Service } = require('./service.model');
const { Deployment } = require('../deployments/deployment.model');
const { Incident } = require('../incidents/incident.model');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Ensures no other active service has the same normalized name in the same environment.
 */
async function ensureUniqueActiveService(name, environment, excludeId = null) {
  const normalizedName = name.trim().toLowerCase();
  const query = {
    normalizedName,
    environment,
    isActive: true,
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existing = await Service.findOne(query);
  if (existing) {
    throw new ApiError(
      409,
      `An active service named "${name.trim()}" already exists in ${environment}.`
    );
  }
}

/**
 * Lists services with search, environment, health status, and pagination.
 */
async function listServices({
  page = 1,
  limit = 20,
  search = '',
  environment = '',
  healthStatus = '',
  includeInactive = 'false',
  sortBy = 'updatedAt',
  sortOrder = 'desc',
} = {}) {
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const query = {};

  if (includeInactive !== 'true') {
    query.isActive = true;
  }

  if (environment) {
    query.environment = environment;
  }

  if (healthStatus) {
    query.healthStatus = healthStatus;
  }

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [
      { name: safeRegex },
      { description: safeRegex },
      { ownerTeam: safeRegex },
    ];
  }

  const allowedSortFields = ['name', 'environment', 'healthStatus', 'createdAt', 'updatedAt'];
  const safeSortField = allowedSortFields.includes(sortBy) ? sortBy : 'updatedAt';
  const safeOrder = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Service.find(query)
      .sort({ [safeSortField]: safeOrder })
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit),
    Service.countDocuments(query),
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
 * Creates a new service (Admin only).
 */
async function createService(payload, userId) {
  const { name, description = '', environment, healthStatus = 'healthy', ownerTeam } = payload;

  await ensureUniqueActiveService(name, environment);

  return Service.create({
    name: name.trim(),
    description: description.trim(),
    environment,
    healthStatus,
    ownerTeam: ownerTeam.trim(),
    createdBy: userId,
    isActive: true,
  });
}

/**
 * Fetches a single service along with its recent deployments, active incidents,
 * and per-service reliability scorecard metrics.
 */
async function getServiceById(serviceId) {
  const service = await Service.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const [
    recentDeployments,
    activeIncidents,
    deploymentOutcomeAgg,
    incidentStatusAgg,
    mttrAgg,
  ] = await Promise.all([
    Deployment.find({ service: service._id })
      .sort({ deployedAt: -1 })
      .limit(5)
      .populate('deployedBy', 'name email role'),
    Incident.find({ service: service._id, status: { $ne: 'RESOLVED' } })
      .sort({ openedAt: -1 })
      .limit(5)
      .populate('reporter', 'name email')
      .populate('assignee', 'name email'),
    Deployment.aggregate([
      { $match: { service: service._id } },
      { $group: { _id: '$outcome', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { service: service._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      {
        $match: {
          service: service._id,
          status: 'RESOLVED',
          resolvedAt: { $ne: null },
          openedAt: { $ne: null },
        },
      },
      {
        $project: {
          durationMs: { $max: [0, { $subtract: ['$resolvedAt', '$openedAt'] }] },
        },
      },
      {
        $group: {
          _id: null,
          totalDurationMs: { $sum: '$durationMs' },
          resolvedCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const outcomeMap = { SUCCESS: 0, FAILED: 0, ROLLED_BACK: 0 };
  for (const row of deploymentOutcomeAgg) {
    if (Object.prototype.hasOwnProperty.call(outcomeMap, row._id)) {
      outcomeMap[row._id] = row.count;
    }
  }
  const totalDeployments = outcomeMap.SUCCESS + outcomeMap.FAILED + outcomeMap.ROLLED_BACK;
  const successRate =
    totalDeployments > 0
      ? Number(((outcomeMap.SUCCESS / totalDeployments) * 100).toFixed(1))
      : null;

  const statusMap = { OPEN: 0, INVESTIGATING: 0, RESOLVED: 0 };
  for (const row of incidentStatusAgg) {
    if (Object.prototype.hasOwnProperty.call(statusMap, row._id)) {
      statusMap[row._id] = row.count;
    }
  }
  const openIncidentsCount = statusMap.OPEN + statusMap.INVESTIGATING;
  const totalIncidents = openIncidentsCount + statusMap.RESOLVED;

  const mttrSummary = mttrAgg[0];
  const avgMttrMs =
    mttrSummary && mttrSummary.resolvedCount > 0
      ? mttrSummary.totalDurationMs / mttrSummary.resolvedCount
      : null;
  const mttr = formatDurationHoursMinutes(avgMttrMs);

  return {
    service,
    recentDeployments,
    activeIncidents,
    metrics: {
      totalDeployments,
      successfulDeployments: outcomeMap.SUCCESS,
      failedDeployments: outcomeMap.FAILED,
      rolledBackDeployments: outcomeMap.ROLLED_BACK,
      successRate,
      totalIncidents,
      openIncidentsCount,
      resolvedIncidentsCount: statusMap.RESOLVED,
      mttr: mttr || { totalMinutes: null, hours: null, minutes: null, formatted: 'N/A' },
    },
  };
}

/**
 * Updates an existing service while enforcing unique active name per environment.
 */
async function updateService(serviceId, payload) {
  const service = await Service.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const nextName = payload.name !== undefined ? payload.name.trim() : service.name;
  const nextEnvironment =
    payload.environment !== undefined ? payload.environment : service.environment;

  if (service.isActive && (payload.name !== undefined || payload.environment !== undefined)) {
    await ensureUniqueActiveService(nextName, nextEnvironment, service._id);
  }

  if (payload.name !== undefined) service.name = nextName;
  if (payload.description !== undefined) service.description = payload.description.trim();
  if (payload.environment !== undefined) service.environment = nextEnvironment;
  if (payload.healthStatus !== undefined) service.healthStatus = payload.healthStatus;
  if (payload.ownerTeam !== undefined) service.ownerTeam = payload.ownerTeam.trim();

  await service.save();
  return service;
}

/**
 * Soft-deactivates a service so historical deployments and incidents remain intact.
 */
async function deactivateService(serviceId) {
  const service = await Service.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  if (!service.isActive) {
    throw new ApiError(400, 'Service is already deactivated.');
  }

  service.isActive = false;
  await service.save();
  return service;
}

module.exports = {
  listServices,
  createService,
  getServiceById,
  updateService,
  deactivateService,
};
