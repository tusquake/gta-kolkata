import './welcomeTour.css';
import { TOUR_SLIDES, TourState, hasSeenTour, markTourSeen } from './welcomeTourData';

const el = (cls: string, tag = 'div', text?: string): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Full-screen "what can I do?" tour. All text is set with textContent. */
export class WelcomeTour {
  private readonly root = el('wt-root');
  private readonly state = new TourState();
  private readonly icon = el('wt-icon');
  private readonly bn = el('wt-bn', 'h2');
  private readonly en = el('wt-en', 'div');
  private readonly list = el('wt-lines', 'ul');
  private readonly keys = el('wt-keys');
  private readonly dots = el('wt-dots');
  private readonly back = el('wt-btn', 'button', 'Back');
  private readonly next = el('wt-btn wt-primary', 'button', 'Next');
  private readonly skip = el('wt-skip', 'button', 'Skip tour');
  private readonly store: Storage | null;
  /** Called when the tour closes (finished or skipped). */
  onClose: (() => void) | null = null;

  constructor() {
    let store: Storage | null = null;
    try {
      store = window.localStorage;
    } catch {
      store = null;
    }
    this.store = store;
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'How to play');
    const card = el('wt-card');
    const nav = el('wt-nav');
    nav.append(this.back, this.dots, this.next);
    card.append(this.icon, this.bn, this.en, this.list, this.keys, nav, this.skip);
    this.root.append(card);
    document.body.appendChild(this.root);
    this.back.addEventListener('click', () => this.go(-1));
    this.next.addEventListener('click', () => this.go(1));
    this.skip.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (this.root.hidden) return;
      if (e.code === 'ArrowRight' || e.code === 'Enter') this.go(1);
      else if (e.code === 'ArrowLeft') this.go(-1);
      else if (e.code === 'Escape') this.close();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    this.render();
  }

  get seen(): boolean {
    return hasSeenTour(this.store);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  show(): void {
    this.state.reset();
    this.render();
    this.root.hidden = false;
    this.next.focus();
  }

  private go(dir: 1 | -1): void {
    if (dir === 1) {
      if (!this.state.next()) return this.close();
    } else this.state.prev();
    this.render();
  }

  private close(): void {
    this.root.hidden = true;
    markTourSeen(this.store);
    this.onClose?.();
  }

  private render(): void {
    const s = TOUR_SLIDES[this.state.index]!;
    this.icon.textContent = s.icon;
    this.bn.textContent = s.bengali;
    this.en.textContent = s.english;
    this.list.replaceChildren(
      ...s.lines.map((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        return li;
      }),
    );
    this.keys.replaceChildren(
      ...s.keys.map((k) => {
        const kbd = document.createElement('kbd');
        kbd.textContent = k;
        return kbd;
      }),
    );
    this.dots.replaceChildren(
      ...TOUR_SLIDES.map((_, i) => {
        const d = document.createElement('span');
        d.className = i === this.state.index ? 'wt-dot on' : 'wt-dot';
        return d;
      }),
    );
    this.back.hidden = this.state.isFirst;
    this.next.textContent = this.state.isLast ? "Let's go" : 'Next';
    this.skip.hidden = this.state.isLast;
  }
}
