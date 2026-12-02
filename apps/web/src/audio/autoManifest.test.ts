import { describe, expect, it } from 'vitest';
import { buildAutoManifest, isSongFile } from './autoManifest';
import { MusicLibrary, parseManifest } from './manifest';

describe('buildAutoManifest', () => {
  it('ignores non-audio and unsafe names', () => {
    expect(isSongFile('a.mp3')).toBe(true);
    expect(isSongFile('README.md')).toBe(false);
    expect(isSongFile('../x.mp3')).toBe(false);
  });
  it('puts every song in general and routes puja files to the pandal', () => {
    const doc = buildAutoManifest(['b.ogg', 'Durga-Puja-agomoni.mp3', 'notes.txt']);
    const parsed = parseManifest(doc);
    expect(parsed.warnings).toEqual([]);
    const lib = new MusicLibrary(parsed.entries);
    expect(lib.zoneTracks('general').length).toBe(2);
    expect(lib.zoneTracks('puja').length).toBe(1);
  });
  it('keeps dhak/drum recordings to the pandal zone only', () => {
    const lib = new MusicLibrary(
      parseManifest(buildAutoManifest(['Dhaak beats from Kolkata.mp3', 'song.mp3'])).entries,
    );
    expect(lib.zoneTracks('general')).toEqual(['file:song.mp3']);
    expect(lib.zoneTracks('puja')).toEqual(['file:Dhaak beats from Kolkata.mp3']);
  });
  it('is empty with no songs', () => {
    expect(buildAutoManifest(['README.md']).tracks).toEqual([]);
  });
});
