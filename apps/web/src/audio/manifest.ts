/** Drop-in user music: assets/audio/music/manifest.json (served at /audio/music/manifest.json). */
import type { TrackInfo } from './tracks';

export interface ManifestEntry {
  /** File inside assets/audio/music/, .mp3 or .ogg. */
  file: string;
  /** Track id to override (a synthesised id like "adda-lofi", or a new custom id). */
  track?: string;
  /** Zone id (landmark id, 'park-street', 'maidan', 'river', ...) the file should play in. */
  zone?: string;
  /** Linear gain 0..2, default 1. */
  gain: number;
  loop: boolean;
  /** 'stream' = HTMLAudioElement (default, low memory), 'decode' = decodeAudioData. */
  mode: 'stream' | 'decode';
  label?: { bengali: string; english: string };
  /** Allowed in Calm mode (default false). */
  calm: boolean;
  /** Allowed in places of worship (default false). */
  sacred: boolean;
}

export interface ParsedManifest {
  entries: ManifestEntry[];
  warnings: string[];
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9 ._()-]*\.(mp3|ogg)$/i;

export const MANIFEST_VERSION = 1;

/** Id used for an entry that only names a zone. */
export const entryTrackId = (e: ManifestEntry): string => e.track ?? `file:${e.file}`;

/** Validates untrusted JSON; bad entries are skipped with a warning, never thrown. */
export function parseManifest(raw: unknown): ParsedManifest {
  const out: ParsedManifest = { entries: [], warnings: [] };
  if (!raw || typeof raw !== 'object') {
    out.warnings.push('manifest is not an object');
    return out;
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== MANIFEST_VERSION)
    out.warnings.push(`unknown manifest version ${String(obj.version)}`);
  if (!Array.isArray(obj.tracks)) {
    out.warnings.push('"tracks" must be an array');
    return out;
  }
  obj.tracks.forEach((item: unknown, i: number) => {
    const w = (m: string) => out.warnings.push(`tracks[${i}]: ${m}`);
    if (!item || typeof item !== 'object') return w('not an object');
    const e = item as Record<string, unknown>;
    if (typeof e.file !== 'string' || !FILE_RE.test(e.file))
      return w('"file" must be a plain .mp3/.ogg file name');
    if (e.track !== undefined && (typeof e.track !== 'string' || !ID_RE.test(e.track)))
      return w('"track" must be a lowercase id like "adda-lofi"');
    if (e.zone !== undefined && (typeof e.zone !== 'string' || !ID_RE.test(e.zone)))
      return w('"zone" must be a lowercase id like "park-street"');
    if (e.track === undefined && e.zone === undefined) return w('needs "track" or "zone"');
    const gain = e.gain === undefined ? 1 : Number(e.gain);
    if (!Number.isFinite(gain) || gain < 0 || gain > 2) return w('"gain" must be 0..2');
    if (e.mode !== undefined && e.mode !== 'stream' && e.mode !== 'decode')
      return w('"mode" must be "stream" or "decode"');
    let label: ManifestEntry['label'];
    if (e.label !== undefined) {
      const l = e.label as Record<string, unknown> | null;
      if (!l || typeof l.bengali !== 'string' || typeof l.english !== 'string')
        return w('"label" needs "bengali" and "english" strings');
      label = { bengali: l.bengali.slice(0, 80), english: l.english.slice(0, 80) };
    }
    out.entries.push({
      file: e.file,
      track: e.track as string | undefined,
      zone: e.zone as string | undefined,
      gain,
      loop: e.loop === undefined ? true : e.loop === true,
      mode: e.mode === 'decode' ? 'decode' : 'stream',
      label,
      calm: e.calm === true,
      sacred: e.sacred === true,
    });
  });
  return out;
}

/** Looks up entries by track id and zone. */
export class MusicLibrary {
  private readonly byId = new Map<string, ManifestEntry>();
  private readonly zones = new Map<string, string[]>();

  constructor(readonly entries: readonly ManifestEntry[] = []) {
    for (const e of entries) {
      const id = entryTrackId(e);
      this.byId.set(id, e);
      if (e.zone) {
        const list = this.zones.get(e.zone) ?? [];
        if (!list.includes(id)) list.push(id);
        this.zones.set(e.zone, list);
      }
    }
  }

  get size(): number {
    return this.byId.size;
  }

  entryFor(trackId: string): ManifestEntry | undefined {
    return this.byId.get(trackId);
  }

  /** Track ids that play in a zone (user files for that zone, in manifest order). */
  zoneTracks(zone: string): readonly string[] {
    return this.zones.get(zone) ?? [];
  }

  /** TrackInfo for every file-backed id, merged over `base` metadata of synthesised tracks. */
  info(id: string, base?: TrackInfo): TrackInfo | undefined {
    const e = this.byId.get(id);
    if (!e) return base;
    return {
      id,
      bengali: e.label?.bengali ?? base?.bengali ?? e.file,
      english: e.label?.english ?? base?.english ?? e.file,
      level: Math.min(1, (base?.level ?? 0.8) * e.gain),
      // Overriding a synthesised track keeps its calm/sacred suitability; the entry can only add.
      calm: e.calm || (base?.calm ?? false),
      sacredSafe: e.sacred || (base?.sacredSafe ?? false),
    };
  }
}

type FetchLike = (url: string) => Promise<{
  ok: boolean;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

/**
 * Fetches and parses the manifest. Fails silently (returns an empty result): Vite answers unknown
 * URLs with index.html, so an HTML content type or unparsable body counts as "no manifest".
 */
export async function fetchManifest(
  url = '/audio/music/manifest.json',
  fetchFn: FetchLike | undefined = typeof fetch === 'function'
    ? (fetch as unknown as FetchLike)
    : undefined,
): Promise<ParsedManifest> {
  const empty: ParsedManifest = { entries: [], warnings: [] };
  if (!fetchFn) return empty;
  try {
    const res = await fetchFn(url);
    const type = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!res.ok || type.includes('html')) return empty;
    return parseManifest(JSON.parse(await res.text()));
  } catch {
    return empty;
  }
}
