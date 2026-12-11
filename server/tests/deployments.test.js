const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const { User } = require('../src/modules/auth/user.model');
const { Service } = require('../src/modules/services/service.model');
const { Deployment } = require('../src/modules/deployments/deployment.model');
const { Incident } = require('../src/modules/incidents/incident.model');

describe('Phase 5: Deployment Management APIs', () => {
  const engineerId = new mongoose.Types.ObjectId();
  const serviceId = new mongoose.Types.ObjectId();
  const deploymentId = new mongoose.Types.ObjectId();
  let engineerToken;

  beforeAll(() => {
    const secret = env.jwtSecret || 'test_jwt_secret_for_jest_suite';
    engineerToken = jwt.sign({ sub: engineerId.toString(), role: 'ENGINEER' }, secret);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockEngineerAuth() {
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: engineerId,
      name: 'Jane Engineer',
      email: 'jane@deploylog.dev',
      role: 'ENGINEER',
      isActive: true,
    });
  }

  test('POST /api/deployments requires failureReason when outcome is FAILED', async () => {
    mockEngineerAuth();

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        service: serviceId.toString(),
        version: 'v1.4.0',
        environment: 'production',
        outcome: 'FAILED',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/Failure reason is required/i);
  });

  test('POST /api/deployments on FAILED production deployment transitions health to critical and emits failureWarning', async () => {
    mockEngineerAuth();

    const serviceSave = jest.fn().mockResolvedValue(true);
    const serviceDoc = {
      _id: serviceId,
      name: 'Checkout API',
      environment: 'production',
      healthStatus: 'healthy',
      isActive: true,
      save: serviceSave,
    };

    jest.spyOn(Service, 'findById').mockResolvedValue(serviceDoc);

    const createdDoc = {
      _id: deploymentId,
      service: serviceId,
      version: 'v2.0.0',
      commitId: 'def5678',
      environment: 'production',
      deployedBy: engineerId,
      outcome: 'FAILED',
      failureReason: 'Container crash loop',
      deployedAt: new Date(),
    };

    jest.spyOn(Deployment, 'create').mockResolvedValue(createdDoc);

    const populateChain = {
      populate: jest.fn().mockReturnThis(),
    };
    populateChain.populate
      .mockReturnValueOnce(populateChain)
      .mockResolvedValueOnce({ ...createdDoc, service: serviceDoc });
    jest.spyOn(Deployment, 'findById').mockReturnValue(populateChain);

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        service: serviceId.toString(),
        version: 'v2.0.0',
        commitId: 'def5678',
        environment: 'production',
        outcome: 'FAILED',
        failureReason: 'Container crash loop',
      });

    expect(res.statusCode).toBe(201);
    expect(serviceDoc.healthStatus).toBe('critical');
    expect(serviceSave).toHaveBeenCalled();
    expect(res.body.data.healthTransition).toMatchObject({
      previous: 'healthy',
      current: 'critical',
      changed: true,
    });
    expect(res.body.data.failureWarning).toMatchObject({
      affectedServiceName: 'Checkout API',
      healthStatus: 'critical',
      suggestCreateIncident: true,
    });
  });

  test('POST /api/deployments on ROLLED_BACK deployment transitions a healthy service to warning', async () => {
    mockEngineerAuth();

    const serviceSave = jest.fn().mockResolvedValue(true);
    const serviceDoc = {
      _id: serviceId,
      name: 'Checkout API',
      environment: 'production',
      healthStatus: 'healthy',
      isActive: true,
      save: serviceSave,
    };

    jest.spyOn(Service, 'findById').mockResolvedValue(serviceDoc);

    const createdDoc = {
      _id: deploymentId,
      service: serviceId,
      version: 'v2.0.2',
      environment: 'production',
      deployedBy: engineerId,
      outcome: 'ROLLED_BACK',
      deployedAt: new Date(),
    };

    jest.spyOn(Deployment, 'create').mockResolvedValue(createdDoc);

    const populateChain = { populate: jest.fn().mockReturnThis() };
    populateChain.populate.mockReturnValueOnce(populateChain).mockResolvedValueOnce(createdDoc);
    jest.spyOn(Deployment, 'findById').mockReturnValue(populateChain);

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        service: serviceId.toString(),
        version: 'v2.0.2',
        environment: 'production',
        outcome: 'ROLLED_BACK',
      });

    expect(res.statusCode).toBe(201);
    expect(serviceDoc.healthStatus).toBe('warning');
    expect(serviceSave).toHaveBeenCalled();
    expect(res.body.data.healthTransition).toMatchObject({
      previous: 'healthy',
      current: 'warning',
      changed: true,
    });
  });

  test('POST /api/deployments does NOT automatically mark a critical service healthy after SUCCESS', async () => {
    mockEngineerAuth();

    const serviceSave = jest.fn().mockResolvedValue(true);
    const serviceDoc = {
      _id: serviceId,
      name: 'Checkout API',
      environment: 'production',
      healthStatus: 'critical',
      isActive: true,
      save: serviceSave,
    };

    jest.spyOn(Service, 'findById').mockResolvedValue(serviceDoc);

    const createdDoc = {
      _id: deploymentId,
      service: serviceId,
      version: 'v2.0.1',
      environment: 'production',
      deployedBy: engineerId,
      outcome: 'SUCCESS',
      deployedAt: new Date(),
    };

    jest.spyOn(Deployment, 'create').mockResolvedValue(createdDoc);

    const populateChain = { populate: jest.fn().mockReturnThis() };
    populateChain.populate.mockReturnValueOnce(populateChain).mockResolvedValueOnce(createdDoc);
    jest.spyOn(Deployment, 'findById').mockReturnValue(populateChain);

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        service: serviceId.toString(),
        version: 'v2.0.1',
        environment: 'production',
        outcome: 'SUCCESS',
      });

    expect(res.statusCode).toBe(201);
    expect(serviceDoc.healthStatus).toBe('critical');
    expect(serviceSave).not.toHaveBeenCalled();
    expect(res.body.data.healthTransition.changed).toBe(false);
    expect(res.body.data.failureWarning).toBeUndefined();
  });

  test('POST /api/deployments rejects deactivated services with 400', async () => {
    mockEngineerAuth();

    jest.spyOn(Service, 'findById').mockResolvedValue({
      _id: serviceId,
      name: 'Legacy API',
      environment: 'staging',
      isActive: false,
    });

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        service: serviceId.toString(),
        version: 'v0.9.0',
        outcome: 'SUCCESS',
      });

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/deactivated service/i);
  });

  test('GET /api/deployments and GET /api/deployments/:id return history, linked incidents, and reject invalid IDs', async () => {
    mockEngineerAuth();

    const listChain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    listChain.populate.mockReturnValueOnce(listChain).mockResolvedValueOnce([
      { _id: deploymentId, version: 'v2.0.1', outcome: 'SUCCESS' },
    ]);
    jest.spyOn(Deployment, 'find').mockReturnValue(listChain);
    jest.spyOn(Deployment, 'countDocuments').mockResolvedValue(1);

    const listRes = await request(app)
      .get('/api/deployments?outcome=SUCCESS')
      .set('Authorization', `Bearer ${engineerToken}`);

    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const invalidIdRes = await request(app)
      .get('/api/deployments/invalid-id')
      .set('Authorization', `Bearer ${engineerToken}`);
    expect(invalidIdRes.statusCode).toBe(400);

    const detailChain = { populate: jest.fn().mockReturnThis() };
    detailChain.populate.mockReturnValueOnce(detailChain).mockResolvedValueOnce({
      _id: deploymentId,
      version: 'v2.0.1',
      outcome: 'SUCCESS',
    });
    jest.spyOn(Deployment, 'findById').mockReturnValue(detailChain);

    const incChain = {
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    incChain.populate.mockReturnValueOnce(incChain).mockResolvedValueOnce([]);
    jest.spyOn(Incident, 'find').mockReturnValue(incChain);

    const detailRes = await request(app)
      .get(`/api/deployments/${deploymentId.toString()}`)
      .set('Authorization', `Bearer ${engineerToken}`);

    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.deployment.version).toBe('v2.0.1');
    expect(Array.isArray(detailRes.body.data.linkedIncidents)).toBe(true);
  });
});
