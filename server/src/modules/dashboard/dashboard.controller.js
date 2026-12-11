const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const dashboardService = require('./dashboard.service');

const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats();
  sendSuccess(res, 200, 'Dashboard statistics fetched successfully', stats);
});

const getDeploymentAnalytics = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDeploymentAnalytics();
  sendSuccess(res, 200, 'Deployment analytics fetched successfully', data);
});

const getIncidentAnalytics = asyncHandler(async (req, res) => {
  const data = await dashboardService.getIncidentAnalytics();
  sendSuccess(res, 200, 'Incident analytics fetched successfully', data);
});

module.exports = {
  getStats,
  getDeploymentAnalytics,
  getIncidentAnalytics,
};
