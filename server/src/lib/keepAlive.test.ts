import { describe, expect, it } from 'vitest';

process.env.MONGO_URI ??= 'mongodb://localhost:27017/parda_test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-0123456789-abcdefghij';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-0123456789-abcdefghij';

describe('keep-alive targets', () => {
  it('pings the API and the website route, without trailing slashes', async () => {
    const { pingTargets } = await import('./keepAlive.js');
    expect(pingTargets('https://parda-api.onrender.com/', 'https://parda.vercel.app')).toEqual([
      'https://parda-api.onrender.com/api/health', 'https://parda.vercel.app/api/health',
    ]);
  });
  it('skips a missing website URL', async () => {
    const { pingTargets } = await import('./keepAlive.js');
    expect(pingTargets('https://parda-api.onrender.com', '')).toEqual(['https://parda-api.onrender.com/api/health']);
  });
});
