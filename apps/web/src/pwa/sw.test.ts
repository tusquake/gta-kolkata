import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = process.env['ASSETS_DIR'] ?? resolve(process.cwd(), '../../assets');
const src = readFileSync(resolve(dir, 'sw.js'), 'utf8');
const sw = new Function(
  `${src}; return { strategyFor, isCacheable, cacheNameFor, extractAssetUrls, staleCaches };`,
)() as {
  strategyFor(url: string, method: string, mode: string, origin: string): string;
  isCacheable(status: number, type: string): boolean;
  cacheNameFor(s: string): string;
  extractAssetUrls(html: string): string[];
  staleCaches(names: string[]): string[];
};
const O = 'https://gta.example';

describe('service worker strategies', () => {
  it('hashed assets are cache-first', () => {
    expect(sw.strategyFor(`${O}/assets/index-abc.js`, 'GET', 'cors', O)).toBe('cache-first');
  });
  it('index and navigations are network-first', () => {
    expect(sw.strategyFor(`${O}/`, 'GET', 'navigate', O)).toBe('network-first');
    expect(sw.strategyFor(`${O}/index.html`, 'GET', 'cors', O)).toBe('network-first');
    expect(sw.strategyFor(`${O}/#at=1,2`, 'GET', 'navigate', O)).toBe('network-first');
  });
  it('never touches /api, audio, sw.js, other origins or non-GET', () => {
    for (const u of ['/api/health', '/api', '/audio/music/a.mp3', '/sw.js']) {
      expect(sw.strategyFor(O + u, 'GET', 'cors', O)).toBe('bypass');
    }
    expect(sw.strategyFor('https://cdn.example/assets/x.js', 'GET', 'cors', O)).toBe('bypass');
    expect(sw.strategyFor(`${O}/assets/x.js`, 'POST', 'cors', O)).toBe('bypass');
    expect(sw.strategyFor('not a url', 'GET', 'cors', O)).toBe('bypass');
  });
  it('static files revalidate in the background', () => {
    for (const u of ['/icons/icon-192.png', '/models/taxi.glb', '/manifest.webmanifest']) {
      expect(sw.strategyFor(O + u, 'GET', 'cors', O)).toBe('swr');
    }
  });
  it('only caches successful basic responses', () => {
    expect(sw.isCacheable(200, 'basic')).toBe(true);
    expect(sw.isCacheable(206, 'basic')).toBe(false);
    expect(sw.isCacheable(404, 'basic')).toBe(false);
    expect(sw.isCacheable(200, 'opaque')).toBe(false);
  });
  it('picks separate caches', () => {
    const names = ['cache-first', 'network-first', 'swr'].map(sw.cacheNameFor);
    expect(new Set(names).size).toBe(3);
  });
  it('extracts hashed asset urls from index.html', () => {
    const html =
      '<script type="module" src="/assets/index-1.js"></script><link rel="stylesheet" href="/assets/index-2.css"><link rel="modulepreload" href="/assets/three-3.js"><script src="/assets/index-1.js"></script><a href="/other">';
    expect(sw.extractAssetUrls(html)).toEqual([
      '/assets/index-1.js',
      '/assets/index-2.css',
      '/assets/three-3.js',
    ]);
  });
  it('deletes only old gtak caches', () => {
    expect(sw.staleCaches(['gtak-shell-v0', 'gtak-shell-v1', 'other'])).toEqual(['gtak-shell-v0']);
  });
});
