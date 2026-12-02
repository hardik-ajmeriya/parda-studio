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
  it('GET /api/health answers 503 and says the database is down', async () => {
    const res = await request(await load()).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.data).toMatchObject({ status: 'degraded', db: 'disconnected' });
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

  it('POST /api/quotes/estimate needs at least one window', async () => {
    const res = await request(await load()).post('/api/quotes/estimate').send({ windows: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('windows');
  });

  it('POST /api/quotes/estimate checks sizes and sheer choice', async () => {
    const res = await request(await load()).post('/api/quotes/estimate').send({ windows: [{
      room: 'Living', product: 'curtain_sheer', fabricId: '665f00000000000000000001', widthCm: 5, heightCm: 210 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('windows.0.widthCm');
  });

  it('POST /api/visits/book rejects a past date', async () => {
    const res = await request(await load()).post('/api/visits/book').send({
      customer: { name: 'Test', phone: '+919800000001' }, address: { line1: 'House 1', area: 'Mavdi' }, preferredDate: '2020-01-01', slot: 'morning' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('preferredDate');
  });

  it('POST /api/ai/stylist/chat needs a message', async () => {
    const res = await request(await load()).post('/api/ai/stylist/chat').send({ message: '' });
    expect(res.status).toBe(400);
  });

  it('admin leads need a login', async () => {
    const res = await request(await load()).get('/api/admin/leads');
    expect(res.status).toBe(401);
  });

  it('admin quotes need a login', async () => {
    const res = await request(await load()).get('/api/admin/quotes');
    expect(res.status).toBe(401);
  });

  it('orders and stats need a login', async () => {
    expect((await request(await load()).get('/api/admin/orders')).status).toBe(401);
    expect((await request(await load()).get('/api/admin/stats/monthly')).status).toBe(401);
  });

  it('broken JSON is 400', async () => {
    const res = await request(await load()).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_JSON');
  });
});
