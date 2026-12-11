const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const { stripDangerousKeys } = require('../src/middleware/sanitizeInput');
const errorHandler = require('../src/middleware/errorHandler');

describe('Phase 8: Security, Error Safety & Edge Cases', () => {
  test('stripDangerousKeys removes MongoDB operators ($) and dotted keys recursively', () => {
    const dirty = {
      email: 'user@deploylog.dev',
      $gt: '',
      nested: {
        $ne: null,
        'profile.role': 'ADMIN',
        safe: 'ok',
      },
      list: [{ $where: '1==1', version: 'v1.0.0' }],
    };

    expect(stripDangerousKeys(dirty)).toEqual({
      email: 'user@deploylog.dev',
      nested: { safe: 'ok' },
      list: [{ version: 'v1.0.0' }],
    });
  });

  test('Malformed JSON payload returns 400 without exposing stack trace', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken-json"');

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Malformed JSON request payload');
    expect(res.body.stack).toBeUndefined();
  });

  test('Helmet security headers are applied and x-powered-by is removed', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
  });

  test('errorHandler suppresses internal message and stack trace in production mode', () => {
    const originalEnv = env.nodeEnv;
    env.nodeEnv = 'production';

    const jsonMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    const res = { status: statusMock };

    errorHandler(new Error('Sensitive DB detail'), {}, res, jest.fn());

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      success: false,
      message: 'Internal server error',
    });

    env.nodeEnv = originalEnv;
  });

  test('connectDB surfaces clean error when MongoDB host is unreachable', async () => {
    jest.spyOn(mongoose, 'connect').mockRejectedValueOnce(new Error('connect ECONNREFUSED'));

    await expect(connectDB('mongodb://127.0.0.1:27017/deploylog')).rejects.toThrow(
      /MongoDB connection failed: connect ECONNREFUSED/
    );

    jest.restoreAllMocks();
  });
});
