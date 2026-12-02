/**
 * Zero-config drop-in music: any .mp3/.ogg placed in assets/audio/music/ becomes a background
 * song (all zones, calm-safe, looping) unless the folder has its own manifest.json. Keywords in
 * the file name pick zones, e.g. "durga-puja-dhaker-tale.mp3" also plays around the puja pandal.
 */
import type { ManifestEntry } from './manifest';

const SONG_RE = /\.(mp3|ogg)$/i;
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._()-]*$/;

/** Pure percussion / drum recordings: only played near pandals, never as the everywhere-music. */
const PUJA_ONLY = /dhaa?k|dhol|drum|beats/i;

const KEYWORD_ZONES: [RegExp, string][] = [
  [/puja|pujo|durga|dhaa?k|agomoni|mahishasura|bodhon/i, 'puja'],
  [/mahalaya|mahalaya/i, 'mahalaya'],
  [/rabindra|tagore|baul|maidan/i, 'maidan'],
  [/river|ganga|hooghly|nouka|bhatiyali/i, 'river'],
];

export function isSongFile(name: string): boolean {
  return SONG_RE.test(name) && SAFE_NAME.test(name);
}

/** Pure: builds the manifest document for a list of file names (sorted for stable rotation). */
export function buildAutoManifest(files: readonly string[]): {
  version: 1;
  tracks: ManifestEntry[];
} {
  const tracks: ManifestEntry[] = [];
  for (const file of [...files].filter(isSongFile).sort()) {
    const base = { file, gain: 1, loop: true, mode: 'stream' as const, calm: true, sacred: false };
    if (!PUJA_ONLY.test(file)) tracks.push({ ...base, zone: 'general' });
    for (const [re, zone] of KEYWORD_ZONES) if (re.test(file)) tracks.push({ ...base, zone });
  }
  return { version: 1, tracks };
}
