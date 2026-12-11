const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const { User } = require('../src/modules/auth/user.model');
const { Service } = require('../src/modules/services/service.model');
const { Deployment } = require('../src/modules/deployments/deployment.model');
const { Incident } = require('../src/modules/incidents/incident.model');
const { IncidentEvent } = require('../src/modules/incidents/incidentEvent.model');

describe('Phase 6: Incident Management & Investigation Timeline APIs', () => {
  const adminId = new mongoose.Types.ObjectId();
  const engineerId = new mongoose.Types.ObjectId();
  const otherEngineerId = new mongoose.Types.ObjectId();
  const serviceId = new mongoose.Types.ObjectId();
  const deploymentId = new mongoose.Types.ObjectId();
  const incidentId = new mongoose.Types.ObjectId();

  let adminToken;
  let engineerToken;

  beforeAll(() => {
    const secret = env.jwtSecret || 'test_jwt_secret_for_jest_suite';
    adminToken = jwt.sign({ sub: adminId.toString(), role: 'ADMIN' }, secret);
    engineerToken = jwt.sign({ sub: engineerId.toString(), role: 'ENGINEER' }, secret);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockAuth(role = 'ENGINEER') {
    const id = role === 'ADMIN' ? adminId : engineerId;
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: id,
      name: role === 'ADMIN' ? 'Alex Admin' : 'Jane Engineer',
      email: role === 'ADMIN' ? 'admin@deploylog.dev' : 'jane@deploylog.dev',
      role,
      isActive: true,
    });
  }

  function mockPopulatedFindById(model, resolvedValue) {
    const chain = { populate: jest.fn().mockReturnThis() };
    chain.populate
      .mockReturnValueOnce(chain)
      .mockReturnValueOnce(chain)
      .mockReturnValueOnce(chain)
      .mockResolvedValueOnce(resolvedValue);
    return jest.spyOn(model, 'findById').mockReturnValueOnce(chain);
  }

  test('POST /api/incidents creates incident linked to deployment and logs CREATED event', async () => {
    mockAuth('ENGINEER');

    jest.spyOn(Service, 'findById').mockResolvedValue({
      _id: serviceId,
      name: 'Auth API',
      environment: 'production',
    });
    jest.spyOn(Deployment, 'findById').mockResolvedValue({
      _id: deploymentId,
      service: serviceId,
      version: 'v1.4.2',
    });

    const createdIncident = {
      _id: incidentId,
      title: 'Token validation failing',
      description: '500 errors after v1.4.2 rollout',
      service: serviceId,
      deployment: deploymentId,
      severity: 'CRITICAL',
      status: 'OPEN',
      reporter: engineerId,
      openedAt: new Date(),
    };

    jest.spyOn(Incident, 'create').mockResolvedValue(createdIncident);
    const eventCreateSpy = jest.spyOn(IncidentEvent, 'create').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      incident: incidentId,
      eventType: 'CREATED',
    });

    mockPopulatedFindById(Incident, createdIncident);

    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        title: 'Token validation failing',
        description: '500 errors after v1.4.2 rollout',
        service: serviceId.toString(),
        deployment: deploymentId.toString(),
        severity: 'CRITICAL',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.incident.severity).toBe('CRITICAL');
    expect(eventCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        incident: incidentId,
        user: engineerId,
        eventType: 'CREATED',
      })
    );
  });

  test('PUT /api/incidents/:id enforces permission rules for ENGINEER vs ADMIN and records audit events', async () => {
    // Engineer tries to assign another user -> 403
    mockAuth('ENGINEER');
    jest.spyOn(Incident, 'findById').mockResolvedValueOnce({
      _id: incidentId,
      reporter: engineerId,
      assignee: null,
      severity: 'MEDIUM',
      status: 'OPEN',
      service: serviceId,
    });

    const assignForbidden = await request(app)
      .put(`/api/incidents/${incidentId.toString()}`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ assignee: otherEngineerId.toString() });
    expect(assignForbidden.statusCode).toBe(403);

    // Engineer tries to modify someone else's incident -> 403
    jest.spyOn(Incident, 'findById').mockResolvedValueOnce({
      _id: incidentId,
      reporter: otherEngineerId,
      assignee: otherEngineerId,
      severity: 'MEDIUM',
      status: 'OPEN',
      service: serviceId,
    });

    const foreignForbidden = await request(app)
      .put(`/api/incidents/${incidentId.toString()}`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ status: 'INVESTIGATING' });
    expect(foreignForbidden.statusCode).toBe(403);

    // Admin updates status and severity -> 200 and inserts timeline events
    mockAuth('ADMIN');
    const saveMock = jest.fn().mockResolvedValue(true);
    const incidentDoc = {
      _id: incidentId,
      reporter: engineerId,
      assignee: null,
      severity: 'MEDIUM',
      status: 'OPEN',
      service: serviceId,
      save: saveMock,
    };
    jest.spyOn(Incident, 'findById').mockResolvedValueOnce(incidentDoc);
    const insertEventsSpy = jest.spyOn(IncidentEvent, 'insertMany').mockResolvedValue([]);
    mockPopulatedFindById(Incident, { ...incidentDoc, severity: 'HIGH', status: 'INVESTIGATING' });

    const adminUpdate = await request(app)
      .put(`/api/incidents/${incidentId.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ severity: 'HIGH', status: 'INVESTIGATING' });

    expect(adminUpdate.statusCode).toBe(200);
    expect(saveMock).toHaveBeenCalled();
    expect(insertEventsSpy).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ eventType: 'SEVERITY_CHANGE' }),
        expect.objectContaining({ eventType: 'STATUS_CHANGE' }),
      ])
    );
  });

  test('POST & GET /api/incidents/:id/timeline append and return chronological investigation notes', async () => {
    mockAuth('ENGINEER');

    jest.spyOn(Incident, 'findById').mockResolvedValue({ _id: incidentId });
    const createdEventId = new mongoose.Types.ObjectId();
    jest.spyOn(IncidentEvent, 'create').mockResolvedValue({
      _id: createdEventId,
      incident: incidentId,
      user: engineerId,
      eventType: 'NOTE',
      note: 'Checked Redis connection pool.',
      timestamp: new Date(),
    });
    jest.spyOn(IncidentEvent, 'findById').mockReturnValue({
      populate: jest.fn().mockResolvedValue({
        _id: createdEventId,
        eventType: 'NOTE',
        note: 'Checked Redis connection pool.',
        user: { _id: engineerId, name: 'Jane Engineer', role: 'ENGINEER' },
      }),
    });

    const addNoteRes = await request(app)
      .post(`/api/incidents/${incidentId.toString()}/timeline`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ note: 'Checked Redis connection pool.' });

    expect(addNoteRes.statusCode).toBe(201);
    expect(addNoteRes.body.data.event.note).toBe('Checked Redis connection pool.');

    const findChain = {
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockResolvedValue([
        { _id: createdEventId, eventType: 'NOTE', note: 'Checked Redis connection pool.' },
      ]),
    };
    jest.spyOn(IncidentEvent, 'find').mockReturnValue(findChain);

    const listTimelineRes = await request(app)
      .get(`/api/incidents/${incidentId.toString()}/timeline`)
      .set('Authorization', `Bearer ${engineerToken}`);

    expect(listTimelineRes.statusCode).toBe(200);
    expect(listTimelineRes.body.data).toHaveLength(1);
    expect(findChain.sort).toHaveBeenCalledWith({ timestamp: 1 });
  });

  test('PUT /api/incidents/:id/resolve marks incident RESOLVED, sets resolvedAt, and logs RESOLVED event', async () => {
    mockAuth('ENGINEER');

    const saveMock = jest.fn().mockResolvedValue(true);
    const incidentDoc = {
      _id: incidentId,
      reporter: engineerId,
      assignee: engineerId,
      status: 'INVESTIGATING',
      resolvedAt: null,
      save: saveMock,
    };

    jest.spyOn(Incident, 'findById').mockResolvedValueOnce(incidentDoc);
    const eventSpy = jest.spyOn(IncidentEvent, 'create').mockResolvedValue({});
    mockPopulatedFindById(Incident, {
      ...incidentDoc,
      status: 'RESOLVED',
      resolvedAt: new Date(),
    });

    const res = await request(app)
      .put(`/api/incidents/${incidentId.toString()}/resolve`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ resolutionSummary: 'Restarted worker nodes and rolled back config' });

    expect(res.statusCode).toBe(200);
    expect(incidentDoc.status).toBe('RESOLVED');
    expect(incidentDoc.resolvedAt).toBeInstanceOf(Date);
    expect(eventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        incident: incidentId,
        eventType: 'RESOLVED',
      })
    );
  });
});
