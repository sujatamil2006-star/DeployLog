const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const incidentsService = require('./incidents.service');

const getIncidents = asyncHandler(async (req, res) => {
  const result = await incidentsService.listIncidents(req.query);
  sendSuccess(res, 200, 'Incidents fetched successfully', result.items, result.meta);
});

const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentsService.createIncident(req.body, req.user);
  sendSuccess(res, 201, 'Incident created successfully', { incident });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const result = await incidentsService.getIncidentById(req.params.id);
  sendSuccess(res, 200, 'Incident details fetched successfully', result);
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentsService.updateIncident(req.params.id, req.body, req.user);
  sendSuccess(res, 200, 'Incident updated successfully', { incident });
});

const resolveIncident = asyncHandler(async (req, res) => {
  const incident = await incidentsService.resolveIncident(req.params.id, req.body, req.user);
  sendSuccess(res, 200, 'Incident resolved successfully', { incident });
});

const addTimelineNote = asyncHandler(async (req, res) => {
  const event = await incidentsService.addTimelineNote(
    req.params.id,
    req.body.note,
    req.user
  );
  sendSuccess(res, 201, 'Investigation note added to timeline', { event });
});

const getTimeline = asyncHandler(async (req, res) => {
  const events = await incidentsService.getIncidentTimeline(req.params.id);
  sendSuccess(res, 200, 'Incident timeline fetched successfully', events);
});

module.exports = {
  getIncidents,
  createIncident,
  getIncidentById,
  updateIncident,
  resolveIncident,
  addTimelineNote,
  getTimeline,
};
