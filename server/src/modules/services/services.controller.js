const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const servicesService = require('./services.service');

const getServices = asyncHandler(async (req, res) => {
  const result = await servicesService.listServices(req.query);
  sendSuccess(res, 200, 'Services fetched successfully', result.items, result.meta);
});

const createService = asyncHandler(async (req, res) => {
  const service = await servicesService.createService(req.body, req.user._id);
  sendSuccess(res, 201, 'Service created successfully', { service });
});

const getServiceById = asyncHandler(async (req, res) => {
  const result = await servicesService.getServiceById(req.params.id);
  sendSuccess(res, 200, 'Service details fetched successfully', result);
});

const updateService = asyncHandler(async (req, res) => {
  const service = await servicesService.updateService(req.params.id, req.body);
  sendSuccess(res, 200, 'Service updated successfully', { service });
});

const deactivateService = asyncHandler(async (req, res) => {
  const service = await servicesService.deactivateService(req.params.id);
  sendSuccess(res, 200, 'Service deactivated successfully', { service });
});

module.exports = {
  getServices,
  createService,
  getServiceById,
  updateService,
  deactivateService,
};
