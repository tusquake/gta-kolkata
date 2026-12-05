import './platform.css';
import { BENGALI_FONT } from './fonts';
import { moveSelection, stationRows, type StationRow } from '../audio/radioPicker';
import type { Label, Radio } from '../audio/radio';

export interface RadioPickerDeps {
  radio: Radio;
  trackLabel(id: string): Label | null;
  /** What the music manager reports playing right now. */
  current(): Label | null;
  /** Called after a station was chosen (toast, sound). */
  onTune(row: StationRow): void;
}

/** Compact station list (Digit4): arrows or click to choose, Enter to tune, Esc / 4 to close. */
export class RadioPickerPanel {
  private readonly root = document.createElement('div');
  private open_ = false;
  private sel = 0;
  private idleMs = 0;
  private refreshMs = 0;

  constructor(private readonly deps: RadioPickerDeps) {
    this.root.id = 'radio-picker';
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    document.body.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open_;
  }

  show(): void {
    this.sel = this.deps.radio.currentIndex;
    this.open_ = true;
    this.idleMs = 0;
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    this.open_ = false;
    this.root.hidden = true;
  }

  toggle(): void {
    if (this.open_) this.close();
    else this.show();
  }

  move(dir: number): void {
    this.sel = moveSelection(this.sel, dir, this.deps.radio.stations.length);
    this.idleMs = 0;
    this.render();
  }

  /** Tunes to the highlighted station. */
  choose(index = this.sel): void {
    const r = this.deps.radio;
    const st = r.stations[index];
    if (!st) return;
    r.setOn(true);
    r.setStation(st.id);
    this.sel = index;
    const row = this.rows().find((x) => x.id === st.id);
    if (row) this.deps.onTune(row);
    this.idleMs = 0;
    this.render();
  }

  /** Per-frame (real seconds): refreshes now-playing and closes itself after a while. */
  update(dt: number): void {
    if (!this.open_) return;
    this.idleMs += dt * 1000;
    this.refreshMs += dt * 1000;
    if (this.idleMs > 9000) return this.close();
    if (this.refreshMs > 700) {
      this.refreshMs = 0;
      this.render();
    }
  }

  private rows(): StationRow[] {
    return stationRows(this.deps.radio, this.deps.trackLabel, this.deps.current());
  }

  private render(): void {
    this.root.innerHTML = '';
    const h = document.createElement('h4');
    h.textContent = 'রেডিও · Radio stations';
    this.root.append(h);
    this.rows().forEach((r, i) => {
      const b = document.createElement('button');
      b.className = 'st' + (i === this.sel ? ' sel' : '') + (r.active ? ' on' : '');
      b.textContent = `${r.bengali} · ${r.english}`;
      const small = document.createElement('small');
      small.textContent = r.nowPlaying
        ? `${r.active ? 'এখন বাজছে · now playing' : 'শুরু হবে · starts with'}: ${r.nowPlaying.bengali} · ${r.nowPlaying.english}`
        : 'নীরব · silent';
      b.append(small);
      b.addEventListener('click', () => this.choose(i));
      this.root.append(b);
    });
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent =
      '↑ ↓ choose · Enter tune · 4 / Esc close  (plays while you drive · গাড়িতে চালালে বাজে)';
    this.root.append(hint);
  }
}
