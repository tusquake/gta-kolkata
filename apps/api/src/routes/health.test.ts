import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import type { Db } from '../db.js';

const fakeDb = (fail: boolean): Db => ({
  query: async () => {
    if (fail) throw new Error('ECONNREFUSED');
    return { rows: [] };
  },
  end: async () => undefined,
});

describe('GET /health', () => {
  it('returns 200 when the database is reachable', async () => {
    const app = buildApp(fakeDb(false), { logger: false });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', db: { connected: true } });
  });

  it('returns 503 with details when the database is down', async () => {
    const app = buildApp(fakeDb(true), { logger: false });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      status: 'degraded',
      db: { connected: false, error: 'ECONNREFUSED' },
    });
  });
});
