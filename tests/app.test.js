const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const { parseEnv } = require('../src/config/env');
const { errorHandler } = require('../src/middleware/errorHandler');

describe('app setup', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  test('unknown routes return a JSON 404', async () => {
    // Asking for HTML must not return the React page for an API address.
    const res = await request(app).get('/api/unknown').set('Accept', 'text/html');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: 'Route not found: GET /api/unknown',
    });
  });

  test('invalid JSON returns 400', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request body is not valid JSON');
  });

  test('unexpected errors do not leak internal details', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const failing = express();
    failing.get('/', () => {
      throw new Error('secret database detail');
    });
    failing.use(errorHandler);

    const res = await request(failing).get('/');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ success: false, message: 'Something went wrong' });
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe('environment settings', () => {
  const DATABASE_URL = 'postgres://user:pass@localhost:5432/event_portal';
  const JWT_SECRET = 'x'.repeat(32);

  test('uses defaults when values are missing', () => {
    expect(parseEnv({ DATABASE_URL, JWT_SECRET })).toEqual({
      nodeEnv: 'development',
      port: 4000,
      databaseUrl: DATABASE_URL,
      jwtSecret: JWT_SECRET,
      jwtExpiresIn: '8h',
      loginMaxAttempts: 10,
    });
  });

  test.each([
    ['an invalid port', { DATABASE_URL, PORT: 'abc' }, /PORT/],
    ['a missing database', {}, /DATABASE_URL: is required/],
    ['a short JWT secret', { DATABASE_URL, JWT_SECRET: 'short' }, /JWT_SECRET/],
    ['a database that is not PostgreSQL', { DATABASE_URL: 'mysql://a@b/c' }, /PostgreSQL URL/],
    [
      'tests on a normal database',
      { NODE_ENV: 'test', TEST_DATABASE_URL: DATABASE_URL },
      /ends with _test/,
    ],
  ])('rejects %s', (_label, values, message) => {
    expect(() => parseEnv({ JWT_SECRET, ...values })).toThrow(message);
  });
});
