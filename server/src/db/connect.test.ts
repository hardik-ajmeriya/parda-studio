import { describe, expect, it } from 'vitest';
import { connectionHint, dbNameInUri, maskUri, mongoOptions } from './connect.js';

const ATLAS = 'mongodb+srv://parda:S3cret-pass@cluster0.ab1cd.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

describe('MongoDB Atlas support', () => {
  it('hides the password in logs', () => {
    expect(maskUri(ATLAS)).toBe('mongodb+srv://parda:****@cluster0.ab1cd.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0');
    expect(maskUri('mongodb://localhost:27017/parda_studio')).toBe('mongodb://localhost:27017/parda_studio');
  });

  it('uses parda_studio when the Atlas string has no database name', () => {
    expect(dbNameInUri(ATLAS)).toBeNull();
    expect(mongoOptions(ATLAS).dbName).toBe('parda_studio');
    expect(mongoOptions(ATLAS, { dbName: 'parda_demo' }).dbName).toBe('parda_demo');
  });

  it('keeps the database name from the string when there is one', () => {
    const uri = 'mongodb+srv://u:p@cluster0.x.mongodb.net/shop_live?retryWrites=true';
    expect(dbNameInUri(uri)).toBe('shop_live');
    expect(mongoOptions(uri).dbName).toBeUndefined();
  });

  it('gives Atlas more time to answer than a local database', () => {
    expect(mongoOptions(ATLAS).serverSelectionTimeoutMS).toBe(15000);
    expect(mongoOptions('mongodb://localhost/x').serverSelectionTimeoutMS).toBe(5000);
  });

  it('explains common Atlas mistakes', () => {
    expect(connectionHint(new Error('bad auth : authentication failed'), ATLAS)).toMatch(/Database Access/);
    expect(connectionHint(new Error('Server selection timed out after 15000 ms'), ATLAS)).toMatch(/0\.0\.0\.0\/0/);
    expect(connectionHint(new Error('querySrv ENOTFOUND _mongodb._tcp.cluster9.x.mongodb.net'), ATLAS)).toMatch(/cluster address/);
    expect(connectionHint(new Error('x'), 'mongodb+srv://u:p@ss@cluster0.x.mongodb.net/')).toMatch(/URL-encoded/);
  });
});
