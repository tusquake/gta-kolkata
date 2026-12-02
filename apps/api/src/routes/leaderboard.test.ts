import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { createFakeDb } from './fakeDb.js';

const app = (fail = false) => buildApp(createFakeDb({ fail }), { logger: false });
const post = (a: ReturnType<typeof app>, payload: unknown) =>
  a.inject({ method: 'POST', url: '/leaderboard', payload: payload as object });

describe('leaderboard', () => {
  it('inserts scores and lists them top-first, filtered by mission', async () => {
    const a = app();
    const res = await post(a, { player: '  Raja ', mission: 'taxi-run', score: 100 });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: 1 });
    await post(a, { player: 'Mina', mission: 'taxi-run', score: 500 });
    await post(a, { player: 'Other', mission: 'other', score: 900 });
    const list = await a.inject({ method: 'GET', url: '/leaderboard?mission=taxi-run&limit=10' });
    expect(list.statusCode).toBe(200);
    const body = list.json();
    expect(body.map((r: { player: string }) => r.player)).toEqual(['Mina', 'Raja']);
    expect(body[0]).toHaveProperty('createdAt');
    const all = await a.inject({ method: 'GET', url: '/leaderboard' });
    expect(all.json()).toHaveLength(3);
  });

  it('clamps limit to 1..50', async () => {
    const a = app();
    for (let i = 0; i < 60; i++) await post(a, { player: 'p', mission: 'm', score: i });
    const big = await a.inject({ method: 'GET', url: '/leaderboard?limit=999' });
    expect(big.json()).toHaveLength(50);
    const zero = await a.inject({ method: 'GET', url: '/leaderboard?limit=0' });
    expect(zero.json()).toHaveLength(1);
  });

  it('rejects invalid scores, players and missions', async () => {
    const a = app();
    const bad = [
      { player: 'a', mission: 'm', score: -1 },
      { player: 'a', mission: 'm', score: 10_000_001 },
      { player: 'a', mission: 'm', score: 1.5 },
      { player: 'a', mission: 'm', score: 'x' },
      { player: '', mission: 'm', score: 1 },
      { player: '   ', mission: 'm', score: 1 },
      { player: 'x'.repeat(25), mission: 'm', score: 1 },
      { player: 'a', mission: 'Bad Mission', score: 1 },
      { player: 'a', mission: 'm' },
    ];
    for (const payload of bad) expect((await post(a, payload)).statusCode).toBe(400);
  });

  it('returns 503 when the db throws', async () => {
    const a = app(true);
    const p = await post(a, { player: 'a', mission: 'm', score: 1 });
    expect(p.statusCode).toBe(503);
    expect(p.json()).toEqual({ error: 'database unavailable' });
    expect((await a.inject({ method: 'GET', url: '/leaderboard' })).statusCode).toBe(503);
  });
});
