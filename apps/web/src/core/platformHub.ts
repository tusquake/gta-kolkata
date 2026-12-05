/**
 * Platform and quality-of-life glue: gamepad polling and menu navigation, F3 diagnostics, the radio
 * station picker (Digit4) and the save-slot picker. game.ts creates one hub and calls `update`
 * every frame; everything else lives in the classes it owns.
 */
import type * as THREE from 'three';
import type { Input } from './input';
import { GamepadController, type NavEvent, type PadContext } from './gamepad';
import { PerfOverlay, type PerfSources } from '../ui/perfOverlay';
import { RadioPickerPanel } from '../ui/radioPickerPanel';
import { SlotPicker } from '../ui/slotPicker';
import { AUTO_SLOT, SlotStore, defaultSlotName, latestSlot } from '../game/saveSlots';
import type { SaveData } from '../net/saveClient';
import type { Label, Radio } from '../audio/radio';

export interface PlatformDeps {
  input: Input;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  toast(text: string, sub: string, kind: 'good' | 'bad' | 'info', ms: number): void;
  menu: { isOpen: boolean; show(): void; hide(): void };
  /** Any DOM panel (settings, codex, mission log, garage, ...) is open. */
  panelOpen(): boolean;
  context(): PadContext;
  radio: Radio;
  trackLabel(id: string): Label | null;
  currentTrack(): Label | null;
  counts: PerfSources['counts'];
  quality: PerfSources['quality'];
  /** Writes the save to a slot (SaveClient + sidecar via `recordMeta`). */
  saveTo(slot: string, name?: string): Promise<string>;
  applySave(d: SaveData): void;
  fetchFallback(): Promise<{ data: SaveData | null; source: string }>;
  language(): 'bn' | 'en' | 'hi';
}

const PICKER_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'Enter']);
const OVERLAY_SELECTORS = '#slot-picker, #menu, #settings-panel';

export class PlatformHub {
  readonly gamepad: GamepadController;
  readonly perf: PerfOverlay;
  readonly radioPicker: RadioPickerPanel;
  readonly slotPicker: SlotPicker;
  readonly slots: SlotStore;
  /** Real seconds played in the current game (saved with each slot). */
  playSeconds = 0;

  private readonly thumb = document.createElement('canvas');
  private thumbAge = 99;
  private hasThumb = false;
  private lastInfo = { drawCalls: 0, triangles: 0, geometries: 0, textures: 0 };

  constructor(private readonly d: PlatformDeps) {
    this.slots = new SlotStore();
    this.thumb.width = 160;
    this.thumb.height = 90;
    d.renderer.info.autoReset = false; // the composer renders several passes per frame
    this.gamepad = new GamepadController(d.input);
    this.gamepad.onConnect = (id) =>
      d.toast(
        'কন্ট্রোলার যুক্ত হয়েছে',
        `Controller connected: ${id.replace(/\(.*$/, '').slice(0, 48).trim()}`,
        'good',
        3200,
      );
    this.perf = new PerfOverlay({
      renderInfo: () => this.lastInfo,
      counts: d.counts,
      quality: d.quality,
    });
    this.radioPicker = new RadioPickerPanel({
      radio: d.radio,
      trackLabel: d.trackLabel,
      current: d.currentTrack,
      onTune: (row) =>
        d.toast(
          '♪ ' + row.bengali,
          row.nowPlaying ? `${row.english} · ${row.nowPlaying.english}` : row.english,
          'info',
          1800,
        ),
    });
    this.slotPicker = new SlotPicker({
      store: this.slots,
      save: (slot, name) => d.saveTo(slot, name),
      load: (slot) => this.loadSlot(slot),
      remove: (slot) => this.slots.remove(slot),
    });
  }

  // ---- per frame --------------------------------------------------------------------------

  /** Call at the very start of the frame (before any early return), with real seconds. */
  update(rawDt: number): void {
    const d = this.d;
    this.captureRenderInfo();
    this.perf.frame(rawDt);
    if (!d.menu.isOpen) this.playSeconds += rawDt;

    const panels = d.panelOpen() || this.slotPicker.isOpen;
    const ui = d.menu.isOpen || panels || this.radioPicker.isOpen;
    const pad = this.gamepad.poll(rawDt, d.context(), ui);

    if (pad.startPressed) this.pausePressed();
    if (this.radioPicker.isOpen) this.radioNav(pad.nav);
    else if (ui) this.navigateDom(pad.nav);

    const input = d.input;
    if (input.pressed('F3')) this.perf.toggle();
    if (input.pressed('Digit4') && !d.menu.isOpen && !panels && d.context() !== 'photo')
      this.radioPicker.toggle();
    input.pressOnly = this.radioPicker.isOpen ? PICKER_KEYS : null;
    if (this.radioPicker.isOpen) {
      if (input.pressed('ArrowUp')) this.radioPicker.move(-1);
      if (input.pressed('ArrowDown')) this.radioPicker.move(1);
      if (input.pressed('Enter')) this.radioPicker.choose();
      if (input.pressed('Escape')) this.radioPicker.close();
      // The picker owns these keys while open (photo mode cannot be active at the same time).
      for (const k of PICKER_KEYS) input.consume(k);
      this.radioPicker.update(rawDt);
    }
    if (panels || d.menu.isOpen) this.radioPicker.close();
  }

  /** After the frame is rendered: remembers a tiny picture for the save-slot thumbnail. */
  afterRender(rawDt: number): void {
    this.thumbAge += rawDt;
    if (this.thumbAge < 2) return;
    this.thumbAge = 0;
    try {
      const g = this.thumb.getContext('2d');
      if (!g) return;
      g.drawImage(this.d.canvas, 0, 0, this.thumb.width, this.thumb.height);
      this.hasThumb = true;
    } catch {
      /* canvas not readable */
    }
  }

  private captureRenderInfo(): void {
    const info = this.d.renderer.info;
    this.lastInfo = {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
    };
    info.reset();
  }

  // ---- slots ------------------------------------------------------------------------------

  /** Sidecar record (name, play time, thumbnail) for a slot that was just written. */
  recordMeta(slot: string, name?: string): void {
    let thumb = '';
    if (this.hasThumb) {
      try {
        thumb = this.thumb.toDataURL('image/jpeg', 0.6);
      } catch {
        thumb = '';
      }
    }
    const existing = this.slots.meta(slot);
    const lang = this.d.language();
    this.slots.putMeta(slot, {
      name:
        slot === AUTO_SLOT
          ? defaultSlotName(slot, lang)
          : (name?.trim() || existing?.name || defaultSlotName(slot, lang)).slice(0, 24),
      playSeconds: Math.round(this.playSeconds),
      thumb,
    });
  }

  async loadSlot(slot: string): Promise<string> {
    const data = this.slots.data(slot);
    if (!data) return 'কিছু নেই · Nothing saved in that slot';
    this.d.applySave(data);
    this.playSeconds = this.slots.meta(slot)?.playSeconds ?? this.playSeconds;
    this.d.menu.hide();
    return `লোড হয়েছে · Loaded ${this.slots.summary(slot).name}`;
  }

  /** Boot: the newest slot (including the pre-slots single save), else the server copy. */
  async loadLatest(): Promise<{ data: SaveData | null; source: string }> {
    const slot = latestSlot(this.slots.list());
    if (slot) {
      const data = this.slots.data(slot);
      if (data) {
        this.playSeconds = this.slots.meta(slot)?.playSeconds ?? 0;
        return { data, source: 'local' };
      }
    }
    return this.d.fetchFallback();
  }

  // ---- gamepad menu navigation ------------------------------------------------------------

  private pausePressed(): void {
    const d = this.d;
    if (this.slotPicker.isOpen) return this.slotPicker.close();
    if (this.radioPicker.isOpen) return this.radioPicker.close();
    if (d.menu.isOpen) {
      d.menu.hide();
      Promise.resolve(d.canvas.requestPointerLock?.()).catch(() => undefined);
    } else if (d.panelOpen()) this.pressEscape();
    else {
      document.exitPointerLock?.();
      d.menu.show();
    }
  }

  private pressEscape(): void {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
  }

  private radioNav(nav: NavEvent[]): void {
    for (const n of nav) {
      if (n === 'up') this.radioPicker.move(-1);
      else if (n === 'down') this.radioPicker.move(1);
      else if (n === 'confirm') this.radioPicker.choose();
      else if (n === 'back') this.radioPicker.close();
    }
  }

  /** Topmost full-screen overlay (pause menu, slot picker, settings, any other fixed panel). */
  private topOverlay(): HTMLElement | null {
    const named = [...document.querySelectorAll<HTMLElement>(OVERLAY_SELECTORS)].filter(
      (e) => !e.hidden,
    );
    let best: HTMLElement | null = null;
    let bestZ = -1;
    const consider = (e: HTMLElement) => {
      const cs = getComputedStyle(e);
      if (e.hidden || cs.display === 'none' || cs.position !== 'fixed') return;
      const r = e.getBoundingClientRect();
      if (r.width < innerWidth * 0.5 || r.height < innerHeight * 0.5) return;
      const z = Number.parseInt(cs.zIndex, 10);
      if (Number.isFinite(z) && z >= bestZ && z >= 40) {
        best = e;
        bestZ = z;
      }
    };
    for (const e of Array.from(document.body.children) as HTMLElement[]) consider(e);
    for (const e of named) consider(e);
    return best;
  }

  private navigateDom(nav: NavEvent[]): void {
    if (nav.length === 0) return;
    const root = this.topOverlay();
    if (!root) {
      if (nav.includes('back')) this.pressEscape();
      return;
    }
    const items = [
      ...root.querySelectorAll<HTMLElement>(
        'button:not(:disabled), select, input:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
    if (items.length === 0) return;
    const cur = items.findIndex(
      (e) => e === document.activeElement || e.classList.contains('pad-focus'),
    );
    const focus = (i: number) => {
      const el = items[(i + items.length) % items.length]!;
      items.forEach((x) => x.classList.remove('pad-focus'));
      el.classList.add('pad-focus');
      el.focus({ preventScroll: false });
      el.scrollIntoView?.({ block: 'nearest' });
    };
    for (const n of nav) {
      const at = items.findIndex((e) => e.classList.contains('pad-focus'));
      const idx = at >= 0 ? at : cur;
      const el = idx >= 0 ? items[idx] : undefined;
      if (n === 'up') focus(idx < 0 ? 0 : idx - 1);
      else if (n === 'down') focus(idx < 0 ? 0 : idx + 1);
      else if (n === 'left' || n === 'right') {
        const dir = n === 'left' ? -1 : 1;
        if (el instanceof HTMLInputElement && el.type === 'range') {
          if (dir < 0) el.stepDown();
          else el.stepUp();
          el.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (el instanceof HTMLSelectElement) {
          const next = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + dir));
          if (next !== el.selectedIndex) {
            el.selectedIndex = next;
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        } else focus(idx < 0 ? 0 : idx + dir);
      } else if (n === 'confirm') {
        if (el) el.click();
        else focus(0);
      } else if (n === 'back') {
        const play = root.querySelector<HTMLElement>('[data-a="play"]');
        if (root.id === 'menu' && play) play.click();
        else this.pressEscape();
      }
    }
  }
}
