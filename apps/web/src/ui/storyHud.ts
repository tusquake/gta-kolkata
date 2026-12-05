import './storyHud.css';
import { BENGALI_FONT } from './fonts';
import type { Protagonist } from '../story/protagonists';

const pill = (cls: string): HTMLElement => {
  const e = document.createElement('span');
  e.className = `sh-pill ${cls}`;
  e.hidden = true;
  return e;
};

/** Small top-centre readout: who you are (Raater Shohor) and the tracked mission's distance. */
export class StoryHud {
  private readonly root = document.createElement('div');
  private readonly who = pill('sh-who');
  private readonly track = pill('sh-track');
  private readonly arrow = document.createElement('span');
  private readonly trackText = document.createElement('span');

  constructor() {
    this.root.id = 'story-hud';
    this.root.style.fontFamily = BENGALI_FONT;
    this.arrow.className = 'sh-arrow';
    this.arrow.textContent = '▲';
    this.track.append(this.arrow, this.trackText);
    this.root.append(this.who, this.track);
    document.body.appendChild(this.root);
  }

  /** null hides the badge. */
  setProtagonist(p: Protagonist | null): void {
    this.who.hidden = !p;
    if (p) {
      this.who.textContent = `${p.bengali} · ${p.romanised}`;
      this.who.style.setProperty('--sh-colour', p.colour);
    }
  }

  /** null hides the tracker. angle is radians clockwise from straight ahead. */
  setTracking(info: { title: string; distance: number; angle: number } | null): void {
    this.track.hidden = !info;
    if (!info) return;
    this.trackText.textContent = `${info.title} · ${Math.round(info.distance)} m`;
    this.arrow.style.transform = `rotate(${info.angle}rad)`;
  }
}
