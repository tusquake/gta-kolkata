/**
 * X04 share links: Digit7 (or the "Share spot" button in the pause menu) copies a link to your
 * current spot, time and weather; opening such a link teleports you there once the game is loaded.
 * Only the position, the hour and the weather mode are ever shared.
 */
import * as THREE from 'three';
import { pavementNear } from '../activities/pavement';
import {
  buildShareUrl,
  parseShareHash,
  type ShareWeather,
  type SharedSpot,
} from '../game/shareLink';
import { groundHeightAt } from '../world/terrain';
import { formatHour } from '../world/timeOfDay';
import type { Input } from './input';
import type { PlaySession } from './playSession';

export interface ShareDeps {
  session: PlaySession;
  input: Input;
  hour(): number;
  setHour(h: number): void;
  weather(): ShareWeather;
  setWeather(w: ShareWeather): void;
  preload(p: THREE.Vector3): void;
  toast(bn: string, en: string, kind: 'good' | 'bad' | 'info', ms: number): void;
  blocked(): boolean;
}

export class ShareHub {
  constructor(private readonly d: ShareDeps) {
    this.addMenuButton();
  }

  /** The link for where you are right now. */
  currentUrl(): string {
    const f = this.d.session.focus;
    return buildShareUrl(location.origin + location.pathname, {
      x: f.x,
      z: f.z,
      hour: this.d.hour(),
      weather: this.d.weather(),
    });
  }

  update(): void {
    if (this.d.input.pressed('Digit7') && !this.d.blocked()) void this.copy();
  }

  async copy(): Promise<void> {
    const url = this.currentUrl();
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = legacyCopy(url);
    }
    this.d.toast(
      ok ? 'লিংক কপি হয়েছে' : 'লিংক',
      ok ? 'Link to this spot copied: send it to a friend' : url,
      ok ? 'good' : 'info',
      ok ? 2800 : 9000,
    );
  }

  /** Teleports to the spot in the page's #hash (if any), then clears the hash. */
  applyFromHash(hash: string = location.hash): boolean {
    const spot = parseShareHash(hash);
    if (!spot) return false;
    this.apply(spot);
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {
      /* not allowed here */
    }
    return true;
  }

  apply(spot: SharedSpot): void {
    const d = this.d;
    if (spot.hour !== undefined) d.setHour(spot.hour);
    if (spot.weather) d.setWeather(spot.weather);
    if (spot.x !== undefined && spot.z !== undefined) {
      const p = pavementNear(spot.x, spot.z);
      d.session.forceOnFoot({ x: p.x, y: groundHeightAt(p.x, p.z) + 1.2, z: p.z });
      d.preload(new THREE.Vector3(p.x, 0, p.z));
    }
    d.toast(
      'শেয়ার করা জায়গা',
      `Shared spot · ${formatHour(d.hour())} · ${d.weather()}`,
      'info',
      3600,
    );
  }

  private addMenuButton(): void {
    const panel = document.querySelector('#menu .panel');
    if (!panel) return;
    const b = document.createElement('button');
    b.textContent = '🔗 Share spot · শেয়ার';
    b.title = 'Copy a link to your current spot, time and weather (key 7)';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.copy().then(() => {
        const note = panel.querySelector('.note');
        if (note) note.textContent = 'Link copied · ' + this.currentUrl();
      });
    });
    panel.querySelector('.note')?.before(b);
  }
}

function legacyCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
