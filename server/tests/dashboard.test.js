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
const { formatDurationHoursMinutes } = require('../src/modules/dashboard/dashboard.service');

describe('Phase 7: Dashboard & Analytics APIs', () => {
  const userId = new mongoose.Types.ObjectId();
  let token;

  beforeAll(() => {
    const secret = env.jwtSecret || 'test_jwt_secret_for_jest_suite';
    token = jwt.sign({ sub: userId.toString(), role: 'ENGINEER' }, secret);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockAuth() {
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      name: 'Jane Engineer',
      email: 'jane@deploylog.dev',
      role: 'ENGINEER',
      isActive: true,
    });
  }

  test('formatDurationHoursMinutes converts milliseconds to hours and minutes', () => {
    expect(formatDurationHoursMinutes(5400000)).toEqual({
      totalMinutes: 90,
      hours: 1,
      minutes: 30,
      formatted: '1h 30m',
    });
    expect(formatDurationHoursMinutes(null)).toBeNull();
  });

  test('GET /api/dashboard/stats requires auth and computes failureRate, rollbackRate, and MTTR', async () => {
    const unauth = await request(app).get('/api/dashboard/stats');
    expect(unauth.statusCode).toBe(401);

    mockAuth();

    jest.spyOn(Service, 'countDocuments').mockResolvedValue(4);
    jest.spyOn(Deployment, 'aggregate').mockResolvedValue([
      { _id: 'SUCCESS', count: 7 },
      { _id: 'FAILED', count: 2 },
      { _id: 'ROLLED_BACK', count: 1 },
    ]);

    jest.spyOn(Incident, 'aggregate')
      .mockResolvedValueOnce([
        { _id: 'OPEN', count: 2 },
        { _id: 'INVESTIGATING', count: 1 },
        { _id: 'RESOLVED', count: 2 },
      ])
      .mockResolvedValueOnce([
        {
          _id: null,
          totalDurationMs: 2 * 90 * 60 * 1000, // avg = 90m = 1h 30m
          resolvedCount: 2,
        },
      ]);

    jest.spyOn(Incident, 'countDocuments')
      .mockResolvedValueOnce(1) // open critical
      .mockResolvedValueOnce(3); // total critical

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toMatchObject({
      totalServices: 4,
      totalDeployments: 10,
      successfulDeployments: 7,
      failedDeployments: 2,
      rolledBackDeployments: 1,
      failureRate: 20,
      rollbackRate: 10,
      openIncidents: 3,
      criticalIncidents: 1,
      mttr: {
        hours: 1,
        minutes: 30,
        formatted: '1h 30m',
      },
    });
  });

  test('GET /api/dashboard/stats returns safe zero-data empty values when collections are empty', async () => {
    mockAuth();

    jest.spyOn(Service, 'countDocuments').mockResolvedValue(0);
    jest.spyOn(Deployment, 'aggregate').mockResolvedValue([]);
    jest.spyOn(Incident, 'aggregate').mockResolvedValue([]);
    jest.spyOn(Incident, 'countDocuments').mockResolvedValue(0);

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.totalDeployments).toBe(0);
    expect(res.body.data.failureRate).toBe(0);
    expect(res.body.data.rollbackRate).toBe(0);
    expect(res.body.data.mttr.formatted).toBe('N/A');
  });

  test('GET /api/dashboard/deployments returns daily trends, outcome distribution, and latest deployments', async () => {
    mockAuth();

    jest.spyOn(Deployment, 'aggregate')
      .mockResolvedValueOnce([
        { _id: '2026-12-10', total: 3, success: 2, failed: 1, rolledBack: 0 },
      ])
      .mockResolvedValueOnce([
        { _id: 'SUCCESS', count: 2 },
        { _id: 'FAILED', count: 1 },
      ]);

    const depFindChain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    depFindChain.populate
      .mockReturnValueOnce(depFindChain)
      .mockResolvedValueOnce([{ _id: new mongoose.Types.ObjectId(), version: 'v1.0.0' }]);
    jest.spyOn(Deployment, 'find').mockReturnValue(depFindChain);

    const res = await request(app)
      .get('/api/dashboard/deployments')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.deploymentsPerDay).toHaveLength(1);
    expect(res.body.data.outcomeDistribution).toEqual([
      { name: 'SUCCESS', value: 2 },
      { name: 'FAILED', value: 1 },
      { name: 'ROLLED_BACK', value: 0 },
    ]);
    expect(res.body.data.latestDeployments).toHaveLength(1);
  });

  test('GET /api/dashboard/incidents returns distributions, latest incidents, and recent timeline events', async () => {
    mockAuth();

    jest.spyOn(Incident, 'aggregate')
      .mockResolvedValueOnce([
        { _id: 'CRITICAL', count: 1 },
        { _id: 'HIGH', count: 2 },
      ])
      .mockResolvedValueOnce([
        { _id: 'OPEN', count: 2 },
        { _id: 'RESOLVED', count: 1 },
      ]);

    const incFindChain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    incFindChain.populate
      .mockReturnValueOnce(incFindChain)
      .mockResolvedValueOnce([{ _id: new mongoose.Types.ObjectId(), title: 'DB timeout' }]);
    jest.spyOn(Incident, 'find').mockReturnValue(incFindChain);

    const evtFindChain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    evtFindChain.populate
      .mockReturnValueOnce(evtFindChain)
      .mockResolvedValueOnce([{ _id: new mongoose.Types.ObjectId(), eventType: 'NOTE', note: 'Checking' }]);
    jest.spyOn(IncidentEvent, 'find').mockReturnValue(evtFindChain);

    const res = await request(app)
      .get('/api/dashboard/incidents')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.severityDistribution).toHaveLength(4);
    expect(res.body.data.statusDistribution).toHaveLength(3);
    expect(res.body.data.latestIncidents).toHaveLength(1);
    expect(res.body.data.recentEvents).toHaveLength(1);
  });
});
