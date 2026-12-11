const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../src/app');
const { User } = require('../src/modules/auth/user.model');

describe('Phase 3: Authentication & Authorization APIs', () => {
  const engineerId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  let engineerHash;
  let adminHash;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test_jwt_secret_for_jest_suite';
    engineerHash = await bcrypt.hash('Engineer@123', 10);
    adminHash = await bcrypt.hash('Admin@123', 10);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function mockUserDoc(overrides = {}) {
    const base = {
      _id: engineerId,
      name: 'Jane Engineer',
      email: 'jane@deploylog.dev',
      role: 'ENGINEER',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    return { ...base, ...overrides };
  }

  test('POST /api/auth/register creates ENGINEER with hashed password and ignores injected role', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue(null);
    const createSpy = jest.spyOn(User, 'create').mockImplementation(async (doc) =>
      mockUserDoc({
        name: doc.name,
        email: doc.email,
        role: doc.role,
        password: doc.password,
      })
    );

    const res = await request(app).post('/api/auth/register').send({
      name: 'Jane Engineer',
      email: 'jane@deploylog.dev',
      password: 'Password@123',
      role: 'ADMIN',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('ENGINEER');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toBeTruthy();

    const createdPayload = createSpy.mock.calls[0][0];
    expect(createdPayload.password).not.toBe('Password@123');
    expect(await bcrypt.compare('Password@123', createdPayload.password)).toBe(true);
  });

  test('POST /api/auth/register rejects duplicate email with 409', async () => {
    jest.spyOn(User, 'findOne').mockResolvedValue(mockUserDoc());

    const res = await request(app).post('/api/auth/register').send({
      name: 'Jane Duplicate',
      email: 'jane@deploylog.dev',
      password: 'Password@123',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already exists/i);
  });

  test('POST /api/auth/register rejects missing or short fields with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'J',
      email: 'invalid-email',
      password: '123',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  test('POST /api/auth/login succeeds with valid credentials and rejects wrong password', async () => {
    const selectMock = jest.fn().mockResolvedValue(
      mockUserDoc({ password: engineerHash })
    );
    jest.spyOn(User, 'findOne').mockReturnValue({ select: selectMock });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'jane@deploylog.dev',
      password: 'Engineer@123',
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.data.token).toBeTruthy();
    expect(okRes.body.data.user.password).toBeUndefined();

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'jane@deploylog.dev',
      password: 'WrongPassword!',
    });
    expect(badRes.statusCode).toBe(401);
    expect(badRes.body.success).toBe(false);
  });

  test('GET /api/auth/me blocks missing/invalid token and allows valid token', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.statusCode).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.statusCode).toBe(401);

    const selectMock = jest.fn().mockResolvedValue(
      mockUserDoc({ password: engineerHash })
    );
    jest.spyOn(User, 'findOne').mockReturnValue({ select: selectMock });
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jane@deploylog.dev',
      password: 'Engineer@123',
    });
    const token = loginRes.body.data.token;

    jest.spyOn(User, 'findById').mockResolvedValue(mockUserDoc());

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.user.email).toBe('jane@deploylog.dev');
  });

  test('Admin routes (/api/users) enforce ADMIN role and reject invalid user IDs', async () => {
    // Login as ENGINEER
    jest.spyOn(User, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue(mockUserDoc({ password: engineerHash })),
    });
    const engLogin = await request(app).post('/api/auth/login').send({
      email: 'jane@deploylog.dev',
      password: 'Engineer@123',
    });

    jest.spyOn(User, 'findById').mockResolvedValue(mockUserDoc());
    const forbiddenRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${engLogin.body.data.token}`);
    expect(forbiddenRes.statusCode).toBe(403);

    // Login as ADMIN
    jest.spyOn(User, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue(
        mockUserDoc({
          _id: adminId,
          name: 'Alex Admin',
          email: 'admin@deploylog.dev',
          role: 'ADMIN',
          password: adminHash,
        })
      ),
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@deploylog.dev',
      password: 'Admin@123',
    });

    jest.spyOn(User, 'findById').mockResolvedValue(
      mockUserDoc({ _id: adminId, role: 'ADMIN', email: 'admin@deploylog.dev' })
    );

    const invalidIdRes = await request(app)
      .put('/api/users/not-a-valid-id/role')
      .set('Authorization', `Bearer ${adminLogin.body.data.token}`)
      .send({ role: 'ADMIN' });
    expect(invalidIdRes.statusCode).toBe(400);

    const updatedTarget = mockUserDoc({ role: 'ADMIN' });
    jest.spyOn(User, 'findByIdAndUpdate').mockResolvedValue(updatedTarget);

    const updateRes = await request(app)
      .put(`/api/users/${engineerId.toString()}/role`)
      .set('Authorization', `Bearer ${adminLogin.body.data.token}`)
      .send({ role: 'ADMIN' });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.user.role).toBe('ADMIN');
  });
});
