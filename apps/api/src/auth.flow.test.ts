import { describe, expect, it, vi, beforeAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

// In-memory stand-in for the User model so the token flow can be tested without MongoDB.
const store = vi.hoisted(() => ({ user: null as null | Record<string, unknown> }));

vi.mock('./models/User.js', () => {
  const asQuery = (v: unknown) => ({ select: async () => v, then: (r: (x: unknown) => unknown) => Promise.resolve(v).then(r) });
  return {
    User: {
      findOne: ({ phone }: { phone: string }) => asQuery(store.user && store.user.phone === phone ? store.user : null),
      findById: (id: string) => asQuery(store.user && String(store.user._id) === id ? store.user : null),
      updateOne: async (_q: unknown, u: { $inc: { tokenVersion: number } }) => {
        if (store.user) store.user.tokenVersion = (store.user.tokenVersion as number) + u.$inc.tokenVersion;
      },
    },
    publicUser: (u: Record<string, unknown>) => ({ _id: u._id, name: u.name, phone: u.phone, email: null, role: u.role }),
  };
});

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = 'mongodb://localhost:27017/parda_test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789-abcdefghij';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789-abcdefghij';
  store.user = {
    _id: '665f00000000000000000001', name: 'Shop Owner', phone: '+919800000099', role: 'owner', isActive: true, tokenVersion: 0,
    passwordHash: await bcrypt.hash('Sample#Pass123', 4), save: async () => {},
  };
});

describe('auth flow (01-auth in Bruno)', () => {
  it('login → me → refresh → logout → refresh fails', async () => {
    const app = (await import('./app.js')).createApp();
    const agent = request.agent(app);

    const bad = await agent.post('/api/auth/login').send({ phone: '+919800000099', password: 'wrong-password' });
    expect(bad.status).toBe(401);

    const login = await agent.post('/api/auth/login').send({ phone: '+919800000099', password: 'Sample#Pass123' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('owner');
    expect(login.body.data.user).not.toHaveProperty('passwordHash');
    expect(String(login.headers['set-cookie'])).toContain('HttpOnly');
    const token = login.body.data.accessToken;

    const me = await agent.get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.phone).toBe('+919800000099');

    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(typeof refreshed.body.data.accessToken).toBe('string');

    const out = await agent.post('/api/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(out.status).toBe(204);

    // Old refresh token was bumped out by logout.
    const stolen = login.headers['set-cookie'];
    const after = await request(app).post('/api/auth/refresh').set('Cookie', stolen);
    expect(after.status).toBe(401);
  });
});
