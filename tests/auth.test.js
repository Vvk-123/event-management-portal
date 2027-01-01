const http = require('http');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { io: connect } = require('socket.io-client');
const app = require('../src/app');
const env = require('../src/config/env');
const { sequelize, User } = require('../src/models');
const { authorize } = require('../src/middleware/auth');
const { errorHandler } = require('../src/middleware/errorHandler');
const { createLoginLimiter } = require('../src/middleware/rateLimit');
const { startSessionSocket } = require('../src/realtime/sessionSocket');
const { authenticateToken, hashPassword } = require('../src/services/authService');
const { resetDatabase, createUser } = require('./helpers');

const password = 'Correct-Horse-1';
let passwordHash;
let user;

const login = (body = {}) =>
  request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password, ...body });
const getToken = async () => (await login()).body.data.token;
const getMe = (token) =>
  request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

beforeAll(async () => {
  passwordHash = await hashPassword(password);
});
beforeEach(async () => {
  await resetDatabase();
  user = await createUser({ passwordHash });
});
afterAll(() => sequelize.close());

describe('login', () => {
  test('returns a token and the user without secrets', async () => {
    const res = await login({ username: 'ADMIN' });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: user.id,
      name: 'Test Admin',
      username: 'admin',
      role: 'admin',
      timeZone: 'UTC',
    });
    expect((await getMe(res.body.data.token)).body.data.username).toBe('admin');
  });

  test('gives the same answer for a wrong password and an unknown user', async () => {
    const wrongPassword = await login({ password: 'wrong' });
    const unknownUser = await login({ username: 'nobody' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body).toEqual(wrongPassword.body);
  });

  test('lists the missing fields', async () => {
    const res = await request(app).post('/api/auth/login');
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([
      { field: 'username', message: 'Username is required' },
      { field: 'password', message: 'Password is required' },
    ]);
  });

  test('blocks an IP address after too many failures, but not for successes', async () => {
    const limited = express();
    limited.post('/', createLoginLimiter(2), (req, res) =>
      res.sendStatus(req.query.ok ? 200 : 401),
    );
    limited.use(errorHandler);

    const statuses = [];
    for (const url of ['/?ok=1', '/?ok=1', '/?ok=1', '/', '/', '/']) {
      statuses.push((await request(limited).post(url)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 401, 401, 429]);
  });
});

describe('tokens and roles', () => {
  const sign = (secret, options) =>
    jwt.sign({ sid: 'x' }, secret, { subject: String(user.id), ...options });

  test('rejects a missing, forged or expired token', async () => {
    const missing = await request(app).get('/api/auth/me');
    const forged = await getMe(sign('another-secret'));
    const expired = await getMe(sign(env.jwtSecret, { expiresIn: -1 }));

    expect([missing, forged, expired].map(({ status }) => status)).toEqual([401, 401, 401]);
    expect(forged.body.code).toBe('UNAUTHENTICATED');
    expect(expired.body.code).toBe('TOKEN_EXPIRED');
  });

  test.each([['admin', 200], ['user', 403]])(
    'an admin-only route gives %s the status %i',
    async (role, status) => {
      const adminOnly = express();
      adminOnly.get(
        '/',
        (req, _res, next) => {
          req.user = { role };
          next();
        },
        authorize('admin'),
        (_req, res) => res.sendStatus(200),
      );
      adminOnly.use(errorHandler);
      expect((await request(adminOnly).get('/')).status).toBe(status);
    },
  );
});

describe('single login', () => {
  test('a new login ends the old one, in both directions', async () => {
    const safari = await getToken();
    const chrome = await getToken();

    const old = await getMe(safari);
    expect(old.status).toBe(401);
    expect(old.body.code).toBe('SESSION_REPLACED');
    expect((await getMe(chrome)).status).toBe(200);

    const safariAgain = await getToken();
    expect((await getMe(chrome)).body.code).toBe('SESSION_REPLACED');
    expect((await getMe(safariAgain)).status).toBe(200);
  });

  test('only one of several logins at the same moment stays valid', async () => {
    const tokens = await Promise.all([getToken(), getToken(), getToken(), getToken()]);
    const results = await Promise.all(tokens.map(getMe));
    expect(results.filter(({ status }) => status === 200)).toHaveLength(1);
  });

  test('a failed login does not log out the current browser', async () => {
    const token = await getToken();
    await login({ password: 'wrong' });
    expect((await getMe(token)).status).toBe(200);
  });

  test('logout makes the token stop working', async () => {
    const token = await getToken();
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect((await getMe(token)).body.code).toBe('SESSION_ENDED');

    const saved = await User.scope('withSecrets').findByPk(user.id);
    expect(saved.currentSessionId).toBeNull();
  });
});

describe('live logout message', () => {
  let server;
  let io;
  const clients = [];

  const open = (token) => {
    const client = connect(`http://localhost:${server.address().port}`, {
      auth: { token },
      // Polling leaves a cleanup timer that keeps Jest open for 30 seconds.
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    clients.push(client);
    return client;
  };
  const next = (client, event) => new Promise((resolve) => client.once(event, resolve));

  beforeAll(async () => {
    server = http.createServer(app);
    io = startSessionSocket(server, authenticateToken);
    await new Promise((resolve) => server.listen(0, resolve));
  });
  afterEach(() => clients.splice(0).forEach((client) => client.close()));
  afterAll(() => io.close());

  test('the old browser is told at once and disconnected, the new one is not', async () => {
    const safariToken = await getToken();
    const safari = open(safariToken);
    await next(safari, 'session:ready');

    const ended = next(safari, 'session:ended');
    const disconnected = next(safari, 'disconnect');
    const chrome = open(await getToken());
    await next(chrome, 'session:ready');

    expect(await ended).toEqual({
      code: 'SESSION_REPLACED',
      message: expect.stringContaining('another browser'),
    });
    await disconnected;
    expect(chrome.connected).toBe(true);
  });

  test('a browser that was offline gets the message when it reconnects', async () => {
    const oldToken = await getToken();
    await getToken();
    const notice = await next(open(oldToken), 'session:ended');
    expect(notice.code).toBe('SESSION_REPLACED');
  });

  test('a connection without a token is refused', async () => {
    const notice = await next(open(undefined), 'session:ended');
    expect(notice.code).toBe('UNAUTHENTICATED');
  });
});
