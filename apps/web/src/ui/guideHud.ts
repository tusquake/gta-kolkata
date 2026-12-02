import './guideHud.css';
import type { GuideStep } from '../game/guide';

const el = (cls: string, tag = 'div', text?: string): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Compact "what to do next" card with an arrow pointing at the goal. All text via textContent. */
export class GuideHud {
  private readonly root = document.createElement('div');
  private readonly arrow: SVGSVGElement;
  private readonly bn = el('g-bn');
  private readonly en = el('g-en');
  private readonly key = el('g-key', 'kbd');
  private readonly dist = el('g-dist', 'span');
  private readonly prog = el('g-prog', 'span');
  private lastId = '';
  onSkip: (() => void) | null = null;
  onHide: (() => void) | null = null;

  constructor() {
    this.root.id = 'guide';
    this.root.hidden = true;
    const ns = 'http://www.w3.org/2000/svg';
    this.arrow = document.createElementNS(ns, 'svg');
    this.arrow.setAttribute('viewBox', '0 0 34 34');
    this.arrow.setAttribute('class', 'g-arrow');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M17 3 L28 29 L17 23 L6 29 Z');
    path.setAttribute('fill', '#7dffb2');
    path.setAttribute('stroke', '#0b1d12');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linejoin', 'round');
    this.arrow.appendChild(path);
    const text = el('g-text');
    const meta = el('g-meta');
    const skip = el('g-skip', 'button', 'Skip');
    skip.addEventListener('click', () => this.onSkip?.());
    const hide = el('g-hide', 'button', 'Hide (/)');
    hide.addEventListener('click', () => this.onHide?.());
    meta.append(this.key, this.dist, this.prog, skip, hide);
    text.append(this.bn, this.en, meta);
    this.root.append(this.arrow, text);
    document.body.appendChild(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** angle: radians clockwise from straight ahead; null when the step has no map target. */
  show(
    step: GuideStep,
    info: { angle: number | null; distance: number | null; done: number; total: number },
  ): void {
    this.root.hidden = false;
    if (step.id !== this.lastId) {
      this.lastId = step.id;
      this.bn.textContent = step.bengali;
      this.en.textContent = step.english;
      this.key.textContent = step.key ?? '';
      this.key.hidden = !step.key;
      this.root.classList.remove('g-pulse');
      void this.root.offsetWidth;
      this.root.classList.add('g-pulse');
    }
    this.arrow.classList.toggle('g-none', info.angle === null);
    this.arrow.style.transform = `rotate(${info.angle ?? 0}rad)`;
    this.dist.textContent = info.distance === null ? '' : `${Math.round(info.distance)} m`;
    this.prog.textContent = `${info.done}/${info.total}`;
  }
}
