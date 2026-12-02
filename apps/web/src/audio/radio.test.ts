import { describe, expect, it } from 'vitest';
import { RADIO_STATIONS, Radio } from './radio';
import { TRACKS } from './tracks';

describe('Radio', () => {
  it('has original stations including Silence, all with Bengali and English names', () => {
    const names = RADIO_STATIONS.map((s) => s.english);
    expect(names).toEqual(['Puja FM', 'Baul Beats', 'Park Street Jazz', 'Adda Lofi', 'Silence']);
    for (const s of RADIO_STATIONS) {
      expect(s.bengali.length).toBeGreaterThan(0);
      for (const t of s.tracks) expect(TRACKS[t], `${s.id}:${t}`).toBeDefined();
    }
    expect(RADIO_STATIONS.find((s) => s.id === 'silence')!.tracks).toEqual([]);
  });

  it('is off by default and has no label or tracks', () => {
    const r = new Radio();
    expect(r.on).toBe(false);
    expect(r.label()).toBeNull();
    expect(r.tracks()).toBeNull();
  });

  it('switches on at the current station first, then cycles and wraps', () => {
    const r = new Radio();
    expect(r.next().id).toBe('puja-fm');
    expect(r.on).toBe(true);
    const seen = [r.station.id];
    for (let i = 0; i < RADIO_STATIONS.length; i++) seen.push(r.next().id);
    expect(seen).toEqual([
      'puja-fm',
      'baul-beats',
      'park-street-jazz',
      'adda-lofi',
      'silence',
      'puja-fm',
    ]);
  });

  it('shows the station name in both languages while on', () => {
    const r = new Radio();
    r.setOn(true);
    r.setStation('baul-beats');
    expect(r.label()).toEqual({ bengali: 'বাউল বিটস', english: 'Baul Beats' });
    expect(r.tracks()).toEqual(['baul-river', 'baul-maidan']);
    r.setOn(false);
    expect(r.label()).toBeNull();
  });

  it('rejects unknown stations', () => {
    expect(new Radio().setStation('nope')).toBe(false);
  });
});
