import { describe, expect, it, beforeAll } from 'vitest';
import request from 'supertest';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = 'mongodb://localhost:27017/parda_test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789-abcdefghij';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789-abcdefghij';
});

const load = async () => (await import('./app.js')).createApp();

describe('API without a database', () => {
  it('GET /api/health answers', async () => {
    const res = await request(await load()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/auth/login rejects a bad body with field errors', async () => {
    const res = await request(await load()).post('/api/auth/login').send({ phone: '12', password: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty('phone');
    expect(res.body.error.fields).toHaveProperty('password');
  });

  it('GET /api/auth/me without a token is 401', async () => {
    const res = await request(await load()).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/auth/refresh without a cookie is 401', async () => {
    const res = await request(await load()).post('/api/auth/refresh');
    expect(res.status).toBe(401);
  });

  it('unknown route is 404 JSON', async () => {
    const res = await request(await load()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('broken JSON is 400', async () => {
    const res = await request(await load()).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_JSON');
  });
});
