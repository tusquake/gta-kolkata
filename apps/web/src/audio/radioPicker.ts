import type { MusicLibrary } from './manifest';
import type { Label, Radio } from './radio';
import type { TrackInfo } from './tracks';

export interface StationRow {
  id: string;
  bengali: string;
  english: string;
  /** Track name playing (active station) or that would start (others); null for Silence. */
  nowPlaying: Label | null;
  active: boolean;
}

/**
 * Rows for the station picker. `trackLabel(id)` resolves a track id to its names (synthesised
 * tracks and the user's own files alike); `current` is what the music manager reports playing.
 */
export function stationRows(
  radio: Pick<Radio, 'stations' | 'station' | 'on' | 'rotation'>,
  trackLabel: (id: string) => Label | null,
  current: Label | null,
): StationRow[] {
  return radio.stations.map((s) => {
    const active = radio.on && s.id === radio.station.id;
    let now: Label | null = null;
    if (s.tracks.length) {
      const id = s.tracks[(active ? radio.rotation : 0) % s.tracks.length]!;
      now = trackLabel(id);
      if (active && current) now = current;
    }
    return { id: s.id, bengali: s.bengali, english: s.english, nowPlaying: now, active };
  });
}

/** Wraps a list selection by `dir` (+1 / -1). */
export function moveSelection(index: number, dir: number, length: number): number {
  if (length <= 0) return 0;
  return (((index + dir) % length) + length) % length;
}

/** Track ids of the user's own songs (drop-in manifest entries that are not synthesised tracks). */
export function userTrackIds(
  entries: readonly { track?: string; file: string }[],
  isBuiltIn: (id: string) => boolean,
): string[] {
  const ids = entries.map((e) => e.track ?? `file:${e.file}`).filter((id) => !isBuiltIn(id));
  return [...new Set(ids)];
}

/** Track names from synthesised metadata merged with the user's library (null when unknown). */
export function labelFor(
  id: string,
  base: TrackInfo | undefined,
  lib: Pick<MusicLibrary, 'info'> | null,
): Label | null {
  const t = lib ? lib.info(id, base) : base;
  return t ? { bengali: t.bengali, english: t.english } : null;
}
