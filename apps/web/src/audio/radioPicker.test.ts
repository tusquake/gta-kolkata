import { describe, expect, it } from 'vitest';
import { Radio } from './radio';
import { MusicLibrary } from './manifest';
import { TRACK_INFO } from './tracks';
import { labelFor, moveSelection, stationRows, userTrackIds } from './radioPicker';

const label = (id: string) => ({ bengali: 'b-' + id, english: id });

describe('stationRows', () => {
  it('lists all stations and marks the active one only while the radio is on', () => {
    const r = new Radio();
    let rows = stationRows(r, label, null);
    expect(rows.some((x) => x.active)).toBe(false);
    r.setOn(true);
    r.setStation('baul-beats');
    rows = stationRows(r, label, null);
    expect(rows.filter((x) => x.active).map((x) => x.id)).toEqual(['baul-beats']);
    expect(rows.find((x) => x.id === 'silence')!.nowPlaying).toBeNull();
    expect(rows.find((x) => x.id === 'park-street-jazz')!.nowPlaying!.english).toBe(
      'park-street-jazz',
    );
  });
  it('prefers the live label and the rotation for the active station', () => {
    const r = new Radio();
    r.setOn(true);
    r.setStation('puja-fm');
    r.rotation = 1;
    expect(stationRows(r, label, null).find((x) => x.active)!.nowPlaying!.english).toBe('dhunuchi');
    const live = { bengali: 'x', english: 'Live!' };
    expect(stationRows(r, label, live).find((x) => x.active)!.nowPlaying).toBe(live);
  });
  it('includes the My Songs station before Silence and keeps the selection', () => {
    const r = new Radio();
    r.setStation('adda-lofi');
    r.setUserTracks(['file:a.mp3', 'file:b.mp3']);
    const ids = r.stations.map((s) => s.id);
    expect(ids.slice(-2)).toEqual(['my-songs', 'silence']);
    expect(r.station.id).toBe('adda-lofi');
    r.setUserTracks([]);
    expect(r.stations.map((s) => s.id)).not.toContain('my-songs');
    expect(r.station.id).toBe('adda-lofi');
  });
  it('does not leak the user station into other Radio instances', () => {
    new Radio().setUserTracks(['file:a.mp3']);
    expect(new Radio().stations.map((s) => s.id)).not.toContain('my-songs');
  });
});

describe('moveSelection', () => {
  it('wraps both ways', () => {
    expect(moveSelection(0, -1, 5)).toBe(4);
    expect(moveSelection(4, 1, 5)).toBe(0);
    expect(moveSelection(2, 1, 0)).toBe(0);
  });
});

describe('user songs', () => {
  const entries = [
    { file: 'a.mp3', gain: 1, loop: true, mode: 'stream' as const, calm: false, sacred: false },
    {
      file: 'b.mp3',
      track: 'adda-lofi',
      gain: 1,
      loop: true,
      mode: 'stream' as const,
      calm: false,
      sacred: false,
      label: { bengali: 'ব', english: 'Mine' },
    },
  ];
  it('lists only non-built-in ids and labels files from the library', () => {
    expect(userTrackIds(entries, (id) => id in TRACK_INFO)).toEqual(['file:a.mp3']);
    const lib = new MusicLibrary(entries);
    expect(labelFor('file:a.mp3', undefined, lib)).toEqual({ bengali: 'a.mp3', english: 'a.mp3' });
    expect(labelFor('adda-lofi', TRACK_INFO['adda-lofi'], lib)!.english).toBe('Mine');
    expect(labelFor('adda-lofi', TRACK_INFO['adda-lofi'], null)!.english).toBe(
      TRACK_INFO['adda-lofi']!.english,
    );
    expect(labelFor('nope', undefined, null)).toBeNull();
  });
});
