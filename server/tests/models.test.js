const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const { User } = require('../src/modules/auth/user.model');
const { Service } = require('../src/modules/services/service.model');
const { Deployment } = require('../src/modules/deployments/deployment.model');
const { Incident } = require('../src/modules/incidents/incident.model');
const { IncidentEvent } = require('../src/modules/incidents/incidentEvent.model');

describe('Phase 2: Database Connection & Mongoose Models', () => {
  test('connectDB rejects cleanly when MONGO_URI is missing', async () => {
    await expect(connectDB('')).rejects.toThrow('MONGO_URI is not configured');
  });

  test('User schema enforces required fields, valid email, role enum, and hides password by default', async () => {
    const validUser = new User({
      name: 'Alice Admin',
      email: 'ALICE@deploylog.dev',
      password: 'hashed_password_value',
      role: 'ADMIN',
    });

    await expect(validUser.validate()).resolves.toBeUndefined();
    expect(validUser.email).toBe('alice@deploylog.dev');
    expect(User.schema.path('password').options.select).toBe(false);

    const invalidEmailUser = new User({
      name: 'Bob',
      email: 'not-an-email',
      password: 'hashed_password_value',
    });
    await expect(invalidEmailUser.validate()).rejects.toThrow(/valid email/);

    const invalidRoleUser = new User({
      name: 'Bob',
      email: 'bob@deploylog.dev',
      password: 'hashed_password_value',
      role: 'SUPERUSER',
    });
    await expect(invalidRoleUser.validate()).rejects.toThrow(/Role must be ADMIN or ENGINEER/);
  });

  test('Service schema normalizes name, validates enums, and defines partial unique index for active services', async () => {
    const svc = new Service({
      name: '  Auth-API  ',
      description: 'Authentication microservice',
      environment: 'production',
      ownerTeam: 'Platform',
    });

    await expect(svc.validate()).resolves.toBeUndefined();
    expect(svc.name).toBe('Auth-API');
    expect(svc.normalizedName).toBe('auth-api');
    expect(svc.healthStatus).toBe('healthy');
    expect(svc.isActive).toBe(true);

    // Verify partial unique index exists for active service names per environment
    const indexes = Service.schema.indexes();
    const activeUniqueIdx = indexes.find(
      ([fields, opts]) =>
        fields.normalizedName === 1 &&
        fields.environment === 1 &&
        opts.unique === true &&
        opts.partialFilterExpression?.isActive === true
    );
    expect(activeUniqueIdx).toBeDefined();

    const invalidEnv = new Service({
      name: 'Billing',
      environment: 'qa',
      ownerTeam: 'Payments',
    });
    await expect(invalidEnv.validate()).rejects.toThrow(/Environment must be/);
  });

  test('Deployment schema requires failureReason when outcome is FAILED and validates enums', async () => {
    const userId = new mongoose.Types.ObjectId();
    const serviceId = new mongoose.Types.ObjectId();

    const failedMissingReason = new Deployment({
      service: serviceId,
      version: 'v1.2.0',
      environment: 'production',
      deployedBy: userId,
      outcome: 'FAILED',
    });
    await expect(failedMissingReason.validate()).rejects.toThrow(/Failure reason is required/);

    const failedWithReason = new Deployment({
      service: serviceId,
      version: 'v1.2.1',
      commitId: 'a1b2c3d',
      environment: 'production',
      deployedBy: userId,
      outcome: 'FAILED',
      failureReason: 'Readiness probe failed on port 8080',
    });
    await expect(failedWithReason.validate()).resolves.toBeUndefined();

    const rolledBack = new Deployment({
      service: serviceId,
      version: 'v1.2.0',
      environment: 'staging',
      deployedBy: userId,
      outcome: 'ROLLED_BACK',
    });
    await expect(rolledBack.validate()).resolves.toBeUndefined();
  });

  test('Incident and IncidentEvent schemas validate severity, status, timestamps, and references', async () => {
    const userId = new mongoose.Types.ObjectId();
    const serviceId = new mongoose.Types.ObjectId();

    const incident = new Incident({
      title: 'Checkout 502 errors',
      description: 'Upstream timeout on checkout service',
      service: serviceId,
      severity: 'CRITICAL',
      status: 'OPEN',
      reporter: userId,
    });
    await expect(incident.validate()).resolves.toBeUndefined();
    expect(incident.resolvedAt).toBeNull();

    // Resolving automatically assigns resolvedAt
    incident.status = 'RESOLVED';
    await expect(incident.validate()).resolves.toBeUndefined();
    expect(incident.resolvedAt).toBeInstanceOf(Date);

    // Invalid resolvedAt earlier than openedAt fails validation
    const invalidTimeIncident = new Incident({
      title: 'Invalid timestamp test',
      description: 'Testing timestamp check',
      service: serviceId,
      severity: 'LOW',
      status: 'RESOLVED',
      reporter: userId,
      openedAt: new Date('2026-01-10T10:00:00Z'),
      resolvedAt: new Date('2026-01-10T09:00:00Z'),
    });
    await expect(invalidTimeIncident.validate()).rejects.toThrow(
      /Resolved timestamp cannot be earlier/
    );

    const event = new IncidentEvent({
      incident: incident._id,
      user: userId,
      eventType: 'NOTE',
      note: 'Checked container logs and memory usage.',
    });
    await expect(event.validate()).resolves.toBeUndefined();
    expect(event.timestamp).toBeInstanceOf(Date);
  });
});
