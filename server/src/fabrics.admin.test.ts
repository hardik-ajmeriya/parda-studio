import { describe, expect, it, vi, beforeAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const calls = vi.hoisted(() => ({ updates: [] as unknown[], pushed: [] as unknown[] }));
vi.mock('./modules/stock/stock.service.js', () => ({ moveStock: async () => null, setStock: async () => null }));
vi.mock('./models/Fabric.js', () => ({
  Fabric: {
    exists: async () => true,
    findOne: (match: { name?: RegExp }) => ({ select: () => ({ lean: async () => (match.name && (match.name.test('Honey linen') || match.name.test('Sand slub')) ? { _id: 'f1' } : null) }) }),
    updateOne: async (match: { name?: RegExp; slug?: string }, u: unknown) => {
      calls.updates.push([match, u]);
      const hit = match.name ? match.name.test('Honey linen') || match.name.test('Sand slub') : false;
      return { matchedCount: hit ? 1 : 0 };
    },
    findByIdAndUpdate: (_id: unknown, u: { $push: { images: { $each: unknown[] } } }) => {
      calls.pushed.push(...u.$push.images.$each);
      return { lean: async () => ({ images: u.$push.images.$each }) };
    },
  },
}));

let token = '';
beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.UPLOAD_DIR = `${process.env.TMPDIR || process.env.TEMP || '/tmp'}/parda-test-uploads`;
  process.env.MONGO_URI = 'mongodb://localhost:27017/parda_test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789-abcdefghij';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789-abcdefghij';
  token = jwt.sign({ sub: '665f00000000000000000001', role: 'owner' }, process.env.JWT_ACCESS_SECRET);
});
const app = async () => (await import('./app.js')).createApp();

describe('admin fabrics uploads', () => {
  it('imports a CSV price list', async () => {
    const csv = 'name,quality,pricePerMetre,stockMetres\nHoney linen,standard,480,40\nSand slub,standard,"₹ 1,420",35\nNot a fabric,standard,10,1\nBad row,standard,abc,\n';
    const res = await request(await app()).post('/api/admin/fabrics/import').set('Authorization', `Bearer ${token}`)
      .field('mode', 'update_prices').attach('file', Buffer.from(csv), { filename: 'price-list.csv', contentType: 'text/csv' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ rows: 4, updated: 2, notFound: ['Not a fabric'] });
    expect(res.body.data.errors[0]).toMatchObject({ row: 5 });
    expect((calls.updates[1] as [unknown, { $set: { pricePerMetre: number } }])[1].$set.pricePerMetre).toBe(1420);
  });

  it('rejects a non-image upload', async () => {
    const res = await request(await app()).post('/api/admin/fabrics/665f00000000000000000002/images').set('Authorization', `Bearer ${token}`)
      .attach('images', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_FILE');
  });

  it('saves an image and returns its url', async () => {
    const jpg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
    const res = await request(await app()).post('/api/admin/fabrics/665f00000000000000000002/images').set('Authorization', `Bearer ${token}`)
      .field('kind', 'closeup').attach('images', jpg, { filename: 'x.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(201);
    expect(res.body.data.added[0].url).toMatch(/^\/uploads\/fabrics\/.+\.jpg$/);
    expect(res.body.data.added[0].kind).toBe('closeup');
    const served = await request(await app()).get(res.body.data.added[0].url);
    expect(served.status).toBe(200);
  });

  it('a fitter cannot manage fabrics', async () => {
    const fitter = jwt.sign({ sub: '665f00000000000000000003', role: 'fitter' }, process.env.JWT_ACCESS_SECRET!);
    const res = await request(await app()).get('/api/admin/fabrics').set('Authorization', `Bearer ${fitter}`);
    expect(res.status).toBe(403);
  });
});
