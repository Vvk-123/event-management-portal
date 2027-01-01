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
    const res = await request(app).get('/api/unknown');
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
  test('uses defaults when values are missing', () => {
    expect(parseEnv({})).toEqual({ nodeEnv: 'development', port: 4000 });
  });

  test('rejects an invalid port', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
