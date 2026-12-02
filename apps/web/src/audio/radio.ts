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

export interface Label {
  bengali: string;
  english: string;
}

export class Radio {
  on = false;
  private index = 0;
  /** Bumped by the music manager to rotate between a station's tracks. */
  rotation = 0;

  constructor(readonly stations: readonly RadioStation[] = RADIO_STATIONS) {}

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
