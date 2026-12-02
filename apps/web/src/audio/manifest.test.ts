import { describe, expect, it } from 'vitest';
import { MusicLibrary, entryTrackId, fetchManifest, parseManifest } from './manifest';
import { TRACK_INFO } from './tracks';

describe('parseManifest', () => {
  it('accepts a valid manifest and fills defaults', () => {
    const { entries, warnings } = parseManifest({
      version: 1,
      tracks: [
        { file: 'my song.mp3', track: 'adda-lofi' },
        {
          file: 'raga.ogg',
          zone: 'dakshineswar-kali-temple',
          gain: 0.5,
          sacred: true,
          calm: true,
          mode: 'decode',
        },
        {
          file: 'x.mp3',
          zone: 'park-street',
          label: { bengali: 'গান', english: 'Song' },
          loop: false,
        },
      ],
    });
    expect(warnings).toEqual([]);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      gain: 1,
      loop: true,
      mode: 'stream',
      calm: false,
      sacred: false,
    });
    expect(entries[1]).toMatchObject({ gain: 0.5, mode: 'decode', sacred: true, calm: true });
    expect(entries[2]!.loop).toBe(false);
    expect(entryTrackId(entries[0]!)).toBe('adda-lofi');
    expect(entryTrackId(entries[1]!)).toBe('file:raga.ogg');
  });

  it('skips invalid entries with warnings, never throws', () => {
    const { entries, warnings } = parseManifest({
      tracks: [
        null,
        { file: '../evil.mp3', track: 'adda-lofi' },
        { file: '/abs.mp3', track: 'adda-lofi' },
        { file: 'a.wav', track: 'adda-lofi' },
        { file: 'a.mp3' },
        { file: 'a.mp3', track: 'Bad Id' },
        { file: 'a.mp3', zone: 'ok', gain: 9 },
        { file: 'a.mp3', zone: 'ok', mode: 'nope' },
        { file: 'a.mp3', zone: 'ok', label: { bengali: 1 } },
        { file: 'good.mp3', zone: 'ok' },
      ],
    });
    expect(entries.map((e) => e.file)).toEqual(['good.mp3']);
    expect(warnings).toHaveLength(9);
  });

  it('handles non-manifest input', () => {
    expect(parseManifest(null).entries).toEqual([]);
    expect(parseManifest('x').warnings).toHaveLength(1);
    expect(parseManifest({}).warnings).toHaveLength(1);
    expect(parseManifest({ version: 7, tracks: [] }).warnings).toHaveLength(1);
  });
});

describe('MusicLibrary', () => {
  const lib = new MusicLibrary(
    parseManifest({
      tracks: [
        { file: 'a.mp3', track: 'adda-lofi', gain: 0.5 },
        { file: 'b.mp3', zone: 'maidan', label: { bengali: 'ময়দান', english: 'Maidan Song' } },
      ],
    }).entries,
  );
  it('looks up overrides by track and zone', () => {
    expect(lib.entryFor('adda-lofi')?.file).toBe('a.mp3');
    expect(lib.zoneTracks('maidan')).toEqual(['file:b.mp3']);
    expect(lib.zoneTracks('river')).toEqual([]);
  });
  it('keeps the overridden track suitability and adds labels', () => {
    const base = TRACK_INFO['adda-lofi']!;
    const i = lib.info('adda-lofi', base)!;
    expect(i.calm).toBe(true);
    expect(i.level).toBeCloseTo(base.level * 0.5, 6);
    expect(lib.info('file:b.mp3')).toMatchObject({
      english: 'Maidan Song',
      calm: false,
      sacredSafe: false,
    });
    expect(lib.info('puja-festive', TRACK_INFO['puja-festive'])).toBe(TRACK_INFO['puja-festive']);
  });
});

describe('fetchManifest', () => {
  const res = (body: string, type: string, ok = true) => ({
    ok,
    headers: { get: (n: string) => (n.toLowerCase() === 'content-type' ? type : null) },
    text: async () => body,
  });
  it('parses a JSON response', async () => {
    const m = await fetchManifest('/x', async () =>
      res(JSON.stringify({ tracks: [{ file: 'a.mp3', zone: 'maidan' }] }), 'application/json'),
    );
    expect(m.entries).toHaveLength(1);
  });
  it('treats the Vite index.html fallback as "no manifest"', async () => {
    const m = await fetchManifest('/x', async () =>
      res('<!doctype html><html></html>', 'text/html'),
    );
    expect(m).toEqual({ entries: [], warnings: [] });
  });
  it('fails silently on 404, bad JSON and network errors', async () => {
    expect(
      (await fetchManifest('/x', async () => res('', 'application/json', false))).entries,
    ).toEqual([]);
    expect(
      (await fetchManifest('/x', async () => res('{oops', 'application/json'))).entries,
    ).toEqual([]);
    expect(
      (
        await fetchManifest('/x', async () => {
          throw new Error('offline');
        })
      ).entries,
    ).toEqual([]);
  });
});
