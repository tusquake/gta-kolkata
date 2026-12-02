import { describe, expect, it, vi } from 'vitest';
import { SaveClient, validateSave, type SaveData } from './saveClient';

const sample: SaveData = {
  version: 1,
  savedAt: 1700000000000,
  player: { x: 1, y: 0, z: -2 },
  mode: 'onFoot',
  money: 250,
  chaos: 3,
  hour: 14.5,
  missions: { current: 'taxi-run', completed: ['intro'], collected: ['a'] },
};

const memStorage = (initial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    map: m,
  };
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const downFetch = (() => Promise.reject(new TypeError('network'))) as unknown as typeof fetch;

describe('validateSave', () => {
  it('accepts a valid save', () => {
    expect(validateSave(sample)).toEqual(sample);
  });
  it('rejects garbage', () => {
    const bad: unknown[] = [
      null,
      'x',
      [],
      {},
      { ...sample, version: 2 },
      { ...sample, mode: 'flying' },
      { ...sample, money: NaN },
      { ...sample, money: -1 },
      { ...sample, hour: 24 },
      { ...sample, player: { x: 1, y: 'a', z: 0 } },
      { ...sample, missions: { current: 5, completed: [], collected: [] } },
      { ...sample, missions: { current: null, completed: [1], collected: [] } },
    ];
    for (const b of bad) expect(validateSave(b)).toBeNull();
  });
});

describe('SaveClient', () => {
  it('saves locally and remotely when the API is up', async () => {
    const storage = memStorage();
    const fetchImpl = vi.fn(async () => json({ slot: 'slot1' })) as unknown as typeof fetch;
    const c = new SaveClient({ fetchImpl, storage });
    expect(await c.save(sample)).toEqual({ local: true, remote: true });
    expect(storage.map.has('gta-kolkata:slot1')).toBe(true);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('/api/saves/slot1');
    expect(init.method).toBe('PUT');
  });

  it('loads from the API first', async () => {
    const fetchImpl = (async () =>
      json({ slot: 'slot1', data: sample })) as unknown as typeof fetch;
    const c = new SaveClient({ fetchImpl, storage: memStorage() });
    expect(await c.load()).toEqual({ data: sample, source: 'api' });
  });

  it('falls back to localStorage when the API is down', async () => {
    const storage = memStorage({ 'gta-kolkata:slot1': JSON.stringify(sample) });
    const c = new SaveClient({ fetchImpl: downFetch, storage });
    expect(await c.load()).toEqual({ data: sample, source: 'local' });
    expect((await c.save(sample)).remote).toBe(false);
  });

  it('falls back to local on a 404 and an invalid API payload', async () => {
    const storage = memStorage({ 'gta-kolkata:slot1': JSON.stringify(sample) });
    const f404 = (async () => json({ error: 'nope' }, 404)) as unknown as typeof fetch;
    expect((await new SaveClient({ fetchImpl: f404, storage }).load()).source).toBe('local');
    const fBad = (async () => json({ data: { version: 9 } })) as unknown as typeof fetch;
    expect((await new SaveClient({ fetchImpl: fBad, storage }).load()).source).toBe('local');
  });

  it('returns none for corrupt JSON in storage', async () => {
    const storage = memStorage({ 'gta-kolkata:slot1': '{not json' });
    const c = new SaveClient({ fetchImpl: downFetch, storage });
    expect(await c.load()).toEqual({ data: null, source: 'none' });
  });

  it('rejects an invalid stored save', async () => {
    const storage = memStorage({
      'gta-kolkata:slot1': JSON.stringify({ ...sample, money: 'rich' }),
    });
    const c = new SaveClient({ fetchImpl: downFetch, storage });
    expect((await c.load()).data).toBeNull();
  });

  it('never throws when storage throws', async () => {
    const storage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    const c = new SaveClient({ fetchImpl: downFetch, storage });
    expect(await c.save(sample)).toEqual({ local: false, remote: false });
    expect(await c.load()).toEqual({ data: null, source: 'none' });
  });

  it('submitScore and topScores never throw', async () => {
    const ok = vi.fn(async () => json({ id: 1 }, 201)) as unknown as typeof fetch;
    expect(await new SaveClient({ fetchImpl: ok }).submitScore('a', 'm', 5)).toBe(true);
    expect(await new SaveClient({ fetchImpl: downFetch }).submitScore('a', 'm', 5)).toBe(false);
    expect(await new SaveClient({ fetchImpl: downFetch }).topScores('m', 5)).toEqual([]);
    const rows = [{ player: 'a', mission: 'm', score: 5, createdAt: 'x' }, { junk: true }];
    const list = (async () => json(rows)) as unknown as typeof fetch;
    expect(await new SaveClient({ fetchImpl: list }).topScores('m', 5)).toEqual([rows[0]]);
    const err = (async () => json({ error: 'x' }, 503)) as unknown as typeof fetch;
    expect(await new SaveClient({ fetchImpl: err }).topScores('m')).toEqual([]);
  });
});
