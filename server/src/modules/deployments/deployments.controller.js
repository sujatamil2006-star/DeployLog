const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const deploymentsService = require('./deployments.service');

const getDeployments = asyncHandler(async (req, res) => {
  const result = await deploymentsService.listDeployments(req.query);
  sendSuccess(res, 200, 'Deployments fetched successfully', result.items, result.meta);
});

const createDeployment = asyncHandler(async (req, res) => {
  const result = await deploymentsService.createDeployment(req.body, req.user._id);
  const statusMessage =
    req.body.outcome === 'FAILED'
      ? 'Deployment recorded with failure warning'
      : 'Deployment recorded successfully';
  sendSuccess(res, 201, statusMessage, result);
});

const getDeploymentById = asyncHandler(async (req, res) => {
  const result = await deploymentsService.getDeploymentById(req.params.id);
  sendSuccess(res, 200, 'Deployment details fetched successfully', result);
});

module.exports = {
  getDeployments,
  createDeployment,
  getDeploymentById,
};
