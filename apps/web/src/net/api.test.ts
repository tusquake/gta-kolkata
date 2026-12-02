import { describe, expect, it } from 'vitest';
import { fetchHealth } from './api';

const json = (body: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('fetchHealth', () => {
  it('returns data when the API responds', async () => {
    const body = { status: 'ok', uptime: 1, db: { connected: true } };
    const r = await fetchHealth(json(body));
    expect(r).toEqual({ ok: true, data: body });
  });

  it('still returns the body on a 503 (db down)', async () => {
    const body = {
      status: 'degraded',
      uptime: 1,
      db: { connected: false, error: 'x' },
    };
    const r = await fetchHealth(json(body, 503));
    expect(r.ok && r.data.db.connected).toBe(false);
  });

  it('reports an error instead of throwing when the API is unreachable', async () => {
    const down = (async () => {
      throw new Error('connection refused');
    }) as unknown as typeof fetch;
    const r = await fetchHealth(down);
    expect(r).toEqual({ ok: false, error: 'connection refused' });
  });
});
