import { describe, expect, it, beforeAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Security test: what an attacker would try first, checked without a database.
const ACCESS = 'test-access-secret-0123456789-abcdefghij';
beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = 'mongodb://localhost:27017/parda_test';
  process.env.JWT_ACCESS_SECRET = ACCESS;
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789-abcdefghij';
});
const load = async () => (await import('./app.js')).createApp();
const id = '64b000000000000000000001';
const token = (role: string, secret = ACCESS, opts: jwt.SignOptions = {}) => jwt.sign({ sub: id, role }, secret, { expiresIn: '5m', ...opts });

const ADMIN_ROUTES = ['/api/admin/leads', '/api/admin/quotes', '/api/admin/fabrics', '/api/admin/visits', '/api/admin/orders', '/api/admin/team', '/api/admin/settings', '/api/admin/users', '/api/admin/stats'];

describe('Security', () => {
  it('sends security headers and hides the server stack', async () => {
    const res = await request(await load()).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('every admin area needs a login', async () => {
    const app = await load();
    for (const url of ADMIN_ROUTES) {
      const res = await request(app).get(url);
      expect(res.status, url).toBe(401);
    }
  });

  it('forged tokens are rejected: wrong secret, "none" algorithm, expired, garbage', async () => {
    const app = await load();
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: id, role: 'owner' })).toString('base64url')}.`;
    const forged = [
      token('owner', 'not-the-real-secret-0123456789-abcdefgh'),
      unsigned,
      token('owner', ACCESS, { expiresIn: -10 }),
      'abc.def.ghi',
    ];
    for (const t of forged) {
      const res = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${t}`);
      expect(res.status).toBe(401);
    }
  });

  it('roles are enforced: a fitter cannot see leads, staff cannot manage users', async () => {
    const app = await load();
    expect((await request(app).get('/api/admin/leads').set('Authorization', `Bearer ${token('fitter')}`)).status).toBe(403);
    expect((await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token('staff')}`)).status).toBe(403);
  });

  it('NoSQL injection in the login form is refused before it reaches MongoDB', async () => {
    const app = await load();
    const attacks = [
      { phone: { $ne: null }, password: { $ne: null } },
      { phone: { $gt: '' }, password: 'whatever123' },
      { phone: '+919000000001', password: { $regex: '.*' } },
    ];
    for (const body of attacks) {
      const res = await request(app).post('/api/auth/login').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('oversized request bodies are refused (1 MB limit)', async () => {
    const res = await request(await load()).post('/api/auth/login').set('Content-Type', 'application/json').send(`{"phone":"${'9'.repeat(1_100_000)}"}`);
    expect(res.status).toBe(413);
  });

  it('errors never leak stack traces', async () => {
    const res = await request(await load()).post('/api/auth/login').set('Content-Type', 'application/json').send('{"broken json');
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.(ts|js):\d+/);
  });

  it('login is rate limited against password guessing', async () => {
    const app = await load();
    let limited = false;
    for (let i = 0; i < 30 && !limited; i++) {
      const res = await request(app).post('/api/auth/login').send({ phone: '+91900', password: 'x' });
      if (res.status === 429) limited = true;
    }
    expect(limited).toBe(true);
  });
});
