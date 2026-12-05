import { describe, expect, it } from 'vitest';
import { MAP_LIMIT, buildShareHash, buildShareUrl, parseShareHash } from './shareLink';

describe('buildShareHash', () => {
  it('formats position, time and weather', () => {
    expect(buildShareHash({ x: 62.04, z: -48.26, hour: 18.54, weather: 'clear' })).toBe(
      '#at=62,-48.3&t=18.5&w=clear',
    );
  });
  it('clamps and wraps odd values', () => {
    expect(buildShareHash({ x: 9999, z: -9999, hour: 25, weather: 'monsoon' })).toBe(
      `#at=${MAP_LIMIT},-${MAP_LIMIT}&t=1&w=monsoon`,
    );
    expect(buildShareHash({ x: NaN, z: Infinity, hour: NaN, weather: 'bogus' as never })).toBe(
      '#at=0,0&t=12&w=clear',
    );
  });
  it('replaces an existing hash in a URL', () => {
    expect(
      buildShareUrl('https://example.pages.dev/play/#at=1,1', {
        x: 5,
        z: 6,
        hour: 7,
        weather: 'drizzle',
      }),
    ).toBe('https://example.pages.dev/play/#at=5,6&t=7&w=drizzle');
  });
  it('contains nothing but the three keys', () => {
    const h = buildShareHash({ x: 1, z: 2, hour: 3, weather: 'clear' });
    expect([...h.slice(1).split('&')].map((p) => p.split('=')[0])).toEqual(['at', 't', 'w']);
  });
});

describe('parseShareHash', () => {
  it('round-trips', () => {
    const h = buildShareHash({ x: 120.5, z: -33.2, hour: 18.5, weather: 'drizzle' });
    expect(parseShareHash(h)).toEqual({ x: 120.5, z: -33.2, hour: 18.5, weather: 'drizzle' });
  });
  it('accepts a missing leading #', () => {
    expect(parseShareHash('at=1,2')).toEqual({ x: 1, z: 2 });
  });
  it('clamps coordinates to the map', () => {
    expect(parseShareHash('#at=9999,-9999')).toEqual({ x: MAP_LIMIT, z: -MAP_LIMIT });
  });
  it('clamps time into the day', () => {
    expect(parseShareHash('#t=99')?.hour).toBeCloseTo(23.99);
    expect(parseShareHash('#t=-4')?.hour).toBe(0);
  });
  it('returns null for empty, unrelated or junk hashes', () => {
    for (const h of [
      '',
      '#',
      '#about',
      '#foo=bar',
      '#at=',
      '#at=1',
      '#at=a,b',
      '#t=x',
      '#w=hail',
    ]) {
      expect(parseShareHash(h)).toBeNull();
    }
  });
  it('ignores junk parts but keeps the good ones', () => {
    expect(parseShareHash('#zzz&at=5,6&evil=<script>&w=nope&t=7')).toEqual({
      x: 5,
      z: 6,
      hour: 7,
    });
  });
  it('rejects non-numeric forms that Number() would accept', () => {
    for (const v of ['1e3,5', '0x10,5', ' 3,4', 'Infinity,0', '1,2,3', '--1,2', '1..2,3']) {
      expect(parseShareHash('#at=' + v)).toBeNull();
    }
  });
  it('requires both x and z for a position', () => {
    expect(parseShareHash('#at=5&t=3')).toEqual({ hour: 3 });
  });
  it('first occurrence of a key wins', () => {
    expect(parseShareHash('#at=1,1&at=2,2')).toEqual({ x: 1, z: 1 });
  });
  it('rejects over-long hashes and non-strings', () => {
    expect(parseShareHash('#at=1,1' + '&t=1'.repeat(100))).toBeNull();
    expect(parseShareHash(undefined as never)).toBeNull();
  });
});
