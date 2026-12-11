const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const { User } = require('../src/modules/auth/user.model');
const { Service } = require('../src/modules/services/service.model');
const { Deployment } = require('../src/modules/deployments/deployment.model');
const { Incident } = require('../src/modules/incidents/incident.model');

describe('Phase 4: Service Management APIs', () => {
  const adminId = new mongoose.Types.ObjectId();
  const engineerId = new mongoose.Types.ObjectId();
  const serviceId = new mongoose.Types.ObjectId();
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

  function mockAuthUser(role = 'ADMIN') {
    const id = role === 'ADMIN' ? adminId : engineerId;
    jest.spyOn(User, 'findById').mockResolvedValue({
      _id: id,
      name: role === 'ADMIN' ? 'Alex Admin' : 'Jane Engineer',
      email: role === 'ADMIN' ? 'admin@deploylog.dev' : 'jane@deploylog.dev',
      role,
      isActive: true,
    });
  }

  test('GET /api/services requires authentication and returns paginated services', async () => {
    const unauth = await request(app).get('/api/services');
    expect(unauth.statusCode).toBe(401);

    mockAuthUser('ENGINEER');
    const mockItems = [
      {
        _id: serviceId,
        name: 'Auth API',
        environment: 'production',
        healthStatus: 'healthy',
        ownerTeam: 'Platform',
        isActive: true,
      },
    ];

    const chain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue(mockItems),
    };
    jest.spyOn(Service, 'find').mockReturnValue(chain);
    jest.spyOn(Service, 'countDocuments').mockResolvedValue(1);

    const res = await request(app)
      .get('/api/services?environment=production&healthStatus=healthy')
      .set('Authorization', `Bearer ${engineerToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });

  test('POST /api/services blocks ENGINEER (403) and allows ADMIN (201)', async () => {
    mockAuthUser('ENGINEER');
    const forbidden = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({
        name: 'Payment API',
        environment: 'production',
        ownerTeam: 'Payments',
      });
    expect(forbidden.statusCode).toBe(403);

    mockAuthUser('ADMIN');
    jest.spyOn(Service, 'findOne').mockResolvedValue(null);
    jest.spyOn(Service, 'create').mockImplementation(async (doc) => ({
      _id: serviceId,
      ...doc,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const created = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Payment API',
        description: 'Processes payments',
        environment: 'production',
        ownerTeam: 'Payments',
      });

    expect(created.statusCode).toBe(201);
    expect(created.body.data.service.name).toBe('Payment API');
  });

  test('POST /api/services rejects duplicate active service name in same environment (409) and invalid fields (400)', async () => {
    mockAuthUser('ADMIN');
    jest.spyOn(Service, 'findOne').mockResolvedValue({ _id: serviceId, name: 'Payment API' });

    const duplicate = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'payment api',
        environment: 'production',
        ownerTeam: 'Payments',
      });
    expect(duplicate.statusCode).toBe(409);

    const invalid = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'A',
        environment: 'invalid-env',
        ownerTeam: '',
      });
    expect(invalid.statusCode).toBe(400);
  });

  test('GET /api/services/:id validates ID format and returns service details with linked data', async () => {
    mockAuthUser('ENGINEER');

    const badId = await request(app)
      .get('/api/services/not-an-id')
      .set('Authorization', `Bearer ${engineerToken}`);
    expect(badId.statusCode).toBe(400);

    jest.spyOn(Service, 'findById').mockResolvedValue({
      _id: serviceId,
      name: 'Auth API',
      environment: 'production',
      healthStatus: 'healthy',
      ownerTeam: 'Platform',
      isActive: true,
    });

    const depChain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockResolvedValue([]),
    };
    jest.spyOn(Deployment, 'find').mockReturnValue(depChain);

    const incChain = {
      sort: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
    };
    incChain.populate.mockReturnValueOnce(incChain).mockResolvedValueOnce([]);
    jest.spyOn(Incident, 'find').mockReturnValue(incChain);

    jest.spyOn(Deployment, 'aggregate').mockResolvedValue([
      { _id: 'SUCCESS', count: 3 },
      { _id: 'FAILED', count: 1 },
    ]);
    jest.spyOn(Incident, 'aggregate')
      .mockResolvedValueOnce([
        { _id: 'OPEN', count: 1 },
        { _id: 'RESOLVED', count: 1 },
      ])
      .mockResolvedValueOnce([
        { _id: null, totalDurationMs: 45 * 60 * 1000, resolvedCount: 1 },
      ]);

    const ok = await request(app)
      .get(`/api/services/${serviceId.toString()}`)
      .set('Authorization', `Bearer ${engineerToken}`);

    expect(ok.statusCode).toBe(200);
    expect(ok.body.data.service.name).toBe('Auth API');
    expect(Array.isArray(ok.body.data.recentDeployments)).toBe(true);
    expect(Array.isArray(ok.body.data.activeIncidents)).toBe(true);
    expect(ok.body.data.metrics).toMatchObject({
      totalDeployments: 4,
      successfulDeployments: 3,
      failedDeployments: 1,
      successRate: 75,
      totalIncidents: 2,
      openIncidentsCount: 1,
      mttr: { formatted: '0h 45m' },
    });
  });

  test('PUT & DELETE /api/services/:id allow ADMIN to update and soft-deactivate services', async () => {
    mockAuthUser('ADMIN');

    const saveMock = jest.fn().mockResolvedValue(true);
    const serviceDoc = {
      _id: serviceId,
      name: 'Auth API',
      description: 'Auth',
      environment: 'production',
      healthStatus: 'healthy',
      ownerTeam: 'Platform',
      isActive: true,
      save: saveMock,
    };

    jest.spyOn(Service, 'findById').mockResolvedValue(serviceDoc);
    jest.spyOn(Service, 'findOne').mockResolvedValue(null);

    const updated = await request(app)
      .put(`/api/services/${serviceId.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ healthStatus: 'warning' });

    expect(updated.statusCode).toBe(200);
    expect(serviceDoc.healthStatus).toBe('warning');

    const deactivated = await request(app)
      .delete(`/api/services/${serviceId.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deactivated.statusCode).toBe(200);
    expect(serviceDoc.isActive).toBe(false);
    expect(saveMock).toHaveBeenCalled();
  });
});
