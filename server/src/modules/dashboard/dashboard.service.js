const { Service } = require('../services/service.model');
const { Deployment } = require('../deployments/deployment.model');
const { Incident } = require('../incidents/incident.model');
const { IncidentEvent } = require('../incidents/incidentEvent.model');
const { formatDurationHoursMinutes } = require('../../utils/duration');

/**
 * Computes real-time platform KPIs including failure rate, rollback rate, and MTTR.
 */
async function getDashboardStats() {
  const [
    totalServices,
    deploymentOutcomeCounts,
    incidentStatusCounts,
    criticalOpenCount,
    criticalTotalCount,
    mttrAgg,
  ] = await Promise.all([
    Service.countDocuments({ isActive: true }),
    Deployment.aggregate([
      {
        $group: {
          _id: '$outcome',
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.countDocuments({ severity: 'CRITICAL', status: { $ne: 'RESOLVED' } }),
    Incident.countDocuments({ severity: 'CRITICAL' }),
    Incident.aggregate([
      {
        $match: {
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
  for (const row of deploymentOutcomeCounts) {
    if (Object.prototype.hasOwnProperty.call(outcomeMap, row._id)) {
      outcomeMap[row._id] = row.count;
    }
  }

  const totalDeployments = outcomeMap.SUCCESS + outcomeMap.FAILED + outcomeMap.ROLLED_BACK;
  const failureRate =
    totalDeployments > 0
      ? Number(((outcomeMap.FAILED / totalDeployments) * 100).toFixed(1))
      : 0;
  const rollbackRate =
    totalDeployments > 0
      ? Number(((outcomeMap.ROLLED_BACK / totalDeployments) * 100).toFixed(1))
      : 0;

  const statusMap = { OPEN: 0, INVESTIGATING: 0, RESOLVED: 0 };
  for (const row of incidentStatusCounts) {
    if (Object.prototype.hasOwnProperty.call(statusMap, row._id)) {
      statusMap[row._id] = row.count;
    }
  }

  const unresolvedIncidents = statusMap.OPEN + statusMap.INVESTIGATING;

  const mttrSummary = mttrAgg[0];
  const avgMttrMs =
    mttrSummary && mttrSummary.resolvedCount > 0
      ? mttrSummary.totalDurationMs / mttrSummary.resolvedCount
      : null;
  const mttr = formatDurationHoursMinutes(avgMttrMs);

  return {
    totalServices,
    totalDeployments,
    successfulDeployments: outcomeMap.SUCCESS,
    failedDeployments: outcomeMap.FAILED,
    rolledBackDeployments: outcomeMap.ROLLED_BACK,
    failureRate,
    rollbackRate,
    openIncidents: unresolvedIncidents,
    openStatusCount: statusMap.OPEN,
    investigatingCount: statusMap.INVESTIGATING,
    resolvedIncidents: statusMap.RESOLVED,
    criticalIncidents: criticalOpenCount,
    criticalTotalCount,
    mttr: mttr || {
      totalMinutes: null,
      hours: null,
      minutes: null,
      formatted: 'N/A',
    },
  };
}

/**
 * Returns daily deployment trends, outcome distribution, and latest deployments.
 */
async function getDeploymentAnalytics() {
  const [dailyAggregation, outcomeAggregation, latestDeployments] = await Promise.all([
    Deployment.aggregate([
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$deployedAt' },
          },
          total: { $sum: 1 },
          success: {
            $sum: { $cond: [{ $eq: ['$outcome', 'SUCCESS'] }, 1, 0] },
          },
          failed: {
            $sum: { $cond: [{ $eq: ['$outcome', 'FAILED'] }, 1, 0] },
          },
          rolledBack: {
            $sum: { $cond: [{ $eq: ['$outcome', 'ROLLED_BACK'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 30 },
    ]),
    Deployment.aggregate([
      {
        $group: {
          _id: '$outcome',
          count: { $sum: 1 },
        },
      },
    ]),
    Deployment.find()
      .sort({ deployedAt: -1 })
      .limit(5)
      .populate('service', 'name environment')
      .populate('deployedBy', 'name'),
  ]);

  const deploymentsPerDay = dailyAggregation.map((row) => ({
    date: row._id,
    total: row.total,
    success: row.success,
    failed: row.failed,
    rolledBack: row.rolledBack,
  }));

  const outcomeCounts = { SUCCESS: 0, FAILED: 0, ROLLED_BACK: 0 };
  for (const row of outcomeAggregation) {
    if (Object.prototype.hasOwnProperty.call(outcomeCounts, row._id)) {
      outcomeCounts[row._id] = row.count;
    }
  }

  const outcomeDistribution = [
    { name: 'SUCCESS', value: outcomeCounts.SUCCESS },
    { name: 'FAILED', value: outcomeCounts.FAILED },
    { name: 'ROLLED_BACK', value: outcomeCounts.ROLLED_BACK },
  ];

  return {
    deploymentsPerDay,
    outcomeDistribution,
    latestDeployments,
  };
}

/**
 * Returns incident severity/status distributions, latest incidents, and recent timeline activity.
 */
async function getIncidentAnalytics() {
  const [severityAgg, statusAgg, latestIncidents, recentEvents] = await Promise.all([
    Incident.aggregate([
      {
        $group: {
          _id: '$severity',
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.find()
      .sort({ openedAt: -1 })
      .limit(5)
      .populate('service', 'name environment')
      .populate('assignee', 'name'),
    IncidentEvent.find()
      .sort({ timestamp: -1 })
      .limit(8)
      .populate('user', 'name role')
      .populate('incident', 'title severity status'),
  ]);

  const severityCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const row of severityAgg) {
    if (Object.prototype.hasOwnProperty.call(severityCounts, row._id)) {
      severityCounts[row._id] = row.count;
    }
  }

  const statusCounts = { OPEN: 0, INVESTIGATING: 0, RESOLVED: 0 };
  for (const row of statusAgg) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
      statusCounts[row._id] = row.count;
    }
  }

  const severityDistribution = Object.entries(severityCounts).map(([name, value]) => ({
    name,
    value,
  }));

  const statusDistribution = Object.entries(statusCounts).map(([name, value]) => ({
    name,
    value,
  }));

  return {
    severityDistribution,
    statusDistribution,
    latestIncidents,
    recentEvents,
  };
}

module.exports = {
  formatDurationHoursMinutes,
  getDashboardStats,
  getDeploymentAnalytics,
  getIncidentAnalytics,
};
