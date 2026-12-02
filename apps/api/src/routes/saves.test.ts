import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { createFakeDb } from './fakeDb.js';

const app = (fail = false) => buildApp(createFakeDb({ fail }), { logger: false });

describe('saves', () => {
  it('PUT then GET round-trips and upserts', async () => {
    const a = app();
    const put = await a.inject({ method: 'PUT', url: '/saves/slot1', payload: { data: { a: 1 } } });
    expect(put.statusCode).toBe(200);
    expect(put.json()).toMatchObject({ slot: 'slot1' });
    expect(put.json().updatedAt).toBeTruthy();
    await a.inject({ method: 'PUT', url: '/saves/slot1', payload: { data: { a: 2 } } });
    const get = await a.inject({ method: 'GET', url: '/saves/slot1' });
    expect(get.statusCode).toBe(200);
    expect(get.json()).toMatchObject({ slot: 'slot1', data: { a: 2 } });
  });

  it('404s for a missing slot', async () => {
    const res = await app().inject({ method: 'GET', url: '/saves/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toHaveProperty('error');
  });

  it('rejects bad slot names', async () => {
    const a = app();
    for (const slot of ['BAD', 'a.b', 'x'.repeat(33)]) {
      const res = await a.inject({ method: 'PUT', url: `/saves/${slot}`, payload: { data: {} } });
      expect(res.statusCode).toBe(400);
    }
    expect((await a.inject({ method: 'GET', url: '/saves/Bad!' })).statusCode).toBe(400);
  });

  it('rejects invalid bodies', async () => {
    const a = app();
    const bad = [{}, { data: 'str' }, { data: [1] }, { data: null }];
    for (const payload of bad) {
      const res = await a.inject({ method: 'PUT', url: '/saves/s', payload });
      expect(res.statusCode).toBe(400);
    }
  });

  it('rejects oversize bodies', async () => {
    const payload = { data: { blob: 'x'.repeat(70 * 1024) } };
    const res = await app().inject({ method: 'PUT', url: '/saves/s', payload });
    expect(res.statusCode).toBe(413);
  });

  it('returns 503 when the db throws', async () => {
    const a = app(true);
    const put = await a.inject({ method: 'PUT', url: '/saves/s', payload: { data: {} } });
    expect(put.statusCode).toBe(503);
    expect(put.json()).toEqual({ error: 'database unavailable' });
    const get = await a.inject({ method: 'GET', url: '/saves/s' });
    expect(get.statusCode).toBe(503);
  });
});
