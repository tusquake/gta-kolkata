/** In-vehicle radio: original stations built from the synthesised tracks. */

export interface RadioStation {
  id: string;
  bengali: string;
  english: string;
  /** Track ids, rotated; empty = silence. */
  tracks: readonly string[];
}

export const RADIO_STATIONS: readonly RadioStation[] = [
  { id: 'puja-fm', bengali: 'পুজো এফএম', english: 'Puja FM', tracks: ['puja-festive', 'dhunuchi'] },
  {
    id: 'baul-beats',
    bengali: 'বাউল বিটস',
    english: 'Baul Beats',
    tracks: ['baul-river', 'baul-maidan'],
  },
  {
    id: 'park-street-jazz',
    bengali: 'পার্ক স্ট্রিট জ্যাজ',
    english: 'Park Street Jazz',
    tracks: ['park-street-jazz'],
  },
  { id: 'adda-lofi', bengali: 'আড্ডা লো-ফাই', english: 'Adda Lofi', tracks: ['adda-lofi'] },
  { id: 'silence', bengali: 'নীরবতা', english: 'Silence', tracks: [] },
];

export const USER_STATION_ID = 'my-songs';

export interface Label {
  bengali: string;
  english: string;
}

export class Radio {
  on = false;
  private index = 0;
  /** Bumped by the music manager to rotate between a station's tracks. */
  rotation = 0;

  /** Own copy, so a "My Songs" station can be added without touching the shared list. */
  stations: readonly RadioStation[];

  constructor(stations: readonly RadioStation[] = RADIO_STATIONS) {
    this.stations = [...stations];
  }

  /**
   * Adds (or updates / removes when empty) the "My Songs" station from the drop-in music library;
   * it sits just before Silence. Keeps the current station selected.
   */
  setUserTracks(ids: readonly string[]): void {
    const current = this.station.id;
    const rest = this.stations.filter((s) => s.id !== USER_STATION_ID);
    if (ids.length) {
      const at = Math.max(
        0,
        rest.findIndex((s) => s.id === 'silence'),
      );
      const my: RadioStation = {
        id: USER_STATION_ID,
        bengali: 'আমার গান',
        english: 'My Songs',
        tracks: [...ids],
      };
      rest.splice(at, 0, my);
    }
    this.stations = rest;
    const i = this.stations.findIndex((s) => s.id === current);
    this.index = i < 0 ? 0 : i;
  }

  /** Index of the current station (for list UIs). */
  get currentIndex(): number {
    return this.index;
  }

  get station(): RadioStation {
    return this.stations[this.index]!;
  }

  setOn(on: boolean): void {
    this.on = on;
  }

  setStation(id: string): boolean {
    const i = this.stations.findIndex((s) => s.id === id);
    if (i < 0) return false;
    this.index = i;
    this.rotation = 0;
    return true;
  }

  /** Switches the radio on if needed, then advances to the next station (wrapping). */
  next(): RadioStation {
    if (!this.on) {
      this.on = true;
      return this.station;
    }
    this.index = (this.index + 1) % this.stations.length;
    this.rotation = 0;
    return this.station;
  }

  /** Station name for the HUD, or null when the radio is off. */
  label(): Label | null {
    if (!this.on) return null;
    const s = this.station;
    return { bengali: s.bengali, english: s.english };
  }

  /** Track ids to play, or null when the radio is off. [] means the Silence station. */
  tracks(): readonly string[] | null {
    return this.on ? this.station.tracks : null;
  }
}
