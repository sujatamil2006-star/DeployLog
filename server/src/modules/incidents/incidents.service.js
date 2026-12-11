const ApiError = require('../../utils/ApiError');
const { Incident } = require('./incident.model');
const { IncidentEvent } = require('./incidentEvent.model');
const { Service } = require('../services/service.model');
const { Deployment } = require('../deployments/deployment.model');
const { User } = require('../auth/user.model');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getIdString(ref) {
  if (!ref) return null;
  if (typeof ref === 'object' && ref._id) return ref._id.toString();
  return ref.toString();
}

function ensureIncidentUpdatePermission(incident, user, payload = {}) {
  if (user.role === 'ADMIN') {
    return;
  }

  // Only ADMIN may assign or reassign incidents
  if (payload.assignee !== undefined) {
    throw new ApiError(403, 'Only administrators can assign incidents.');
  }

  const userId = user._id.toString();
  const isReporter = getIdString(incident.reporter) === userId;
  const isAssignee = getIdString(incident.assignee) === userId;

  if (!isReporter && !isAssignee) {
    throw new ApiError(
      403,
      'You only have permission to update incidents you reported or are assigned to.'
    );
  }
}

async function populateIncidentQuery(query) {
  return query
    .populate('service', 'name environment healthStatus ownerTeam')
    .populate('deployment', 'version outcome deployedAt')
    .populate('reporter', 'name email role')
    .populate('assignee', 'name email role');
}

/**
 * Lists incidents with filtering, search, sorting, and pagination.
 */
async function listIncidents({
  page = 1,
  limit = 20,
  severity = '',
  status = '',
  service = '',
  assignee = '',
  search = '',
  sortOrder = 'desc',
} = {}) {
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const query = {};

  if (severity) query.severity = severity;
  if (status) query.status = status;
  if (service) query.service = service;
  if (assignee) query.assignee = assignee;

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ title: safeRegex }, { description: safeRegex }];
  }

  const safeOrder = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    populateIncidentQuery(
      Incident.find(query)
        .sort({ openedAt: safeOrder })
        .skip((parsedPage - 1) * parsedLimit)
        .limit(parsedLimit)
    ),
    Incident.countDocuments(query),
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
 * Creates a new incident after verifying referenced service/deployment/assignee,
 * and records an initial CREATED timeline event.
 */
async function createIncident(payload, user) {
  const service = await Service.findById(payload.service);
  if (!service) {
    throw new ApiError(404, 'Referenced service not found.');
  }

  let deploymentId = null;
  if (payload.deployment) {
    const deployment = await Deployment.findById(payload.deployment);
    if (!deployment) {
      throw new ApiError(404, 'Referenced deployment not found.');
    }
    if (getIdString(deployment.service) !== service._id.toString()) {
      throw new ApiError(400, 'Linked deployment does not belong to the selected service.');
    }
    deploymentId = deployment._id;
  }

  let assigneeId = null;
  if (payload.assignee) {
    if (user.role !== 'ADMIN') {
      throw new ApiError(403, 'Only administrators can assign an incident on creation.');
    }
    const assignee = await User.findById(payload.assignee);
    if (!assignee || !assignee.isActive) {
      throw new ApiError(404, 'Assigned user not found or inactive.');
    }
    assigneeId = assignee._id;
  }

  const incident = await Incident.create({
    title: payload.title.trim(),
    description: payload.description.trim(),
    service: service._id,
    deployment: deploymentId,
    severity: payload.severity || 'MEDIUM',
    status: 'OPEN',
    reporter: user._id,
    assignee: assigneeId,
    openedAt: new Date(),
  });

  await IncidentEvent.create({
    incident: incident._id,
    user: user._id,
    eventType: 'CREATED',
    note: `Incident opened (${incident.severity} severity) for ${service.name}.`,
    metadata: {
      severity: incident.severity,
      deploymentId: deploymentId ? deploymentId.toString() : null,
    },
    timestamp: new Date(),
  });

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  return populated || incident;
}

/**
 * Fetches an incident and its chronological investigation timeline.
 */
async function getIncidentById(incidentId) {
  const incident = await populateIncidentQuery(Incident.findById(incidentId));
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const timeline = await IncidentEvent.find({ incident: incident._id })
    .sort({ timestamp: 1 })
    .populate('user', 'name email role');

  return {
    incident,
    timeline,
  };
}

/**
 * Updates incident properties while appending audit events to IncidentEvents.
 */
async function updateIncident(incidentId, payload, user) {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  ensureIncidentUpdatePermission(incident, user, payload);

  const eventsToRecord = [];

  if (payload.title !== undefined) {
    incident.title = payload.title.trim();
  }
  if (payload.description !== undefined) {
    incident.description = payload.description.trim();
  }

  if (payload.deployment !== undefined) {
    if (!payload.deployment) {
      incident.deployment = null;
    } else {
      const dep = await Deployment.findById(payload.deployment);
      if (!dep) {
        throw new ApiError(404, 'Referenced deployment not found.');
      }
      if (getIdString(dep.service) !== getIdString(incident.service)) {
        throw new ApiError(400, 'Linked deployment does not belong to this incident service.');
      }
      incident.deployment = dep._id;
    }
  }

  if (payload.severity !== undefined && payload.severity !== incident.severity) {
    const previousSeverity = incident.severity;
    incident.severity = payload.severity;
    eventsToRecord.push({
      incident: incident._id,
      user: user._id,
      eventType: 'SEVERITY_CHANGE',
      note: `Severity changed from ${previousSeverity} to ${payload.severity}.`,
      metadata: { from: previousSeverity, to: payload.severity },
      timestamp: new Date(),
    });
  }

  if (payload.assignee !== undefined) {
    const currentAssigneeId = getIdString(incident.assignee);
    const nextAssigneeId = payload.assignee || null;

    if (nextAssigneeId !== currentAssigneeId) {
      let assigneeName = 'Unassigned';
      if (nextAssigneeId) {
        const assigneeUser = await User.findById(nextAssigneeId);
        if (!assigneeUser || !assigneeUser.isActive) {
          throw new ApiError(404, 'Assigned user not found or inactive.');
        }
        assigneeName = assigneeUser.name;
      }

      incident.assignee = nextAssigneeId;
      eventsToRecord.push({
        incident: incident._id,
        user: user._id,
        eventType: 'ASSIGNMENT',
        note: nextAssigneeId
          ? `Incident assigned to ${assigneeName}.`
          : 'Incident unassigned.',
        metadata: { from: currentAssigneeId, to: nextAssigneeId },
        timestamp: new Date(),
      });
    }
  }

  if (payload.status !== undefined && payload.status !== incident.status) {
    const previousStatus = incident.status;
    incident.status = payload.status;
    if (payload.status === 'RESOLVED') {
      incident.resolvedAt = new Date();
    } else {
      incident.resolvedAt = null;
    }

    eventsToRecord.push({
      incident: incident._id,
      user: user._id,
      eventType: payload.status === 'RESOLVED' ? 'RESOLVED' : 'STATUS_CHANGE',
      note: `Status changed from ${previousStatus} to ${payload.status}.`,
      metadata: { from: previousStatus, to: payload.status },
      timestamp: new Date(),
    });
  }

  await incident.save();

  if (eventsToRecord.length > 0) {
    await IncidentEvent.insertMany(eventsToRecord);
  }

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  return populated || incident;
}

/**
 * Resolves an incident and appends a RESOLVED timeline event.
 */
async function resolveIncident(incidentId, payload, user) {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  ensureIncidentUpdatePermission(incident, user, {});

  if (incident.status === 'RESOLVED') {
    throw new ApiError(400, 'Incident is already resolved.');
  }

  const previousStatus = incident.status;
  const summary = (payload?.resolutionSummary || '').trim();

  incident.status = 'RESOLVED';
  incident.resolvedAt = new Date();
  if (summary) {
    incident.resolutionSummary = summary;
  }

  await incident.save();

  await IncidentEvent.create({
    incident: incident._id,
    user: user._id,
    eventType: 'RESOLVED',
    note: summary
      ? `Incident resolved (was ${previousStatus}): ${summary}`
      : `Incident marked as RESOLVED (was ${previousStatus}).`,
    metadata: { from: previousStatus, to: 'RESOLVED' },
    timestamp: new Date(),
  });

  const populated = await populateIncidentQuery(Incident.findById(incident._id));
  return populated || incident;
}

/**
 * Appends an investigation note to the incident timeline without altering prior events.
 */
async function addTimelineNote(incidentId, note, user) {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const event = await IncidentEvent.create({
    incident: incident._id,
    user: user._id,
    eventType: 'NOTE',
    note: note.trim(),
    timestamp: new Date(),
  });

  const populated = await IncidentEvent.findById(event._id).populate('user', 'name email role');
  return populated || event;
}

/**
 * Returns chronological timeline events for a given incident.
 */
async function getIncidentTimeline(incidentId) {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  return IncidentEvent.find({ incident: incident._id })
    .sort({ timestamp: 1 })
    .populate('user', 'name email role');
}

module.exports = {
  listIncidents,
  createIncident,
  getIncidentById,
  updateIncident,
  resolveIncident,
  addTimelineNote,
  getIncidentTimeline,
};
