import { BENGALI_FONT } from '../../ui/fonts';
import '../panel.css';
import { clear, el } from '../dom';
import { pickText, type Lang } from '../types';
import type { Achievements } from './Achievements';

export interface AchievementsPanelOptions {
  parent?: HTMLElement;
  lang?: Lang;
  onClose?: () => void;
}

/** DOM list of achievements with progress bars. */
export class AchievementsPanel {
  readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly title: HTMLElement;
  private lang: Lang;

  constructor(
    private readonly ach: Achievements,
    private readonly opts: AchievementsPanelOptions = {},
  ) {
    this.lang = opts.lang ?? 'both';
    this.element = el('div', 'culture-panel achievements-panel');
    this.element.hidden = true;
    this.element.style.fontFamily = BENGALI_FONT;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Pran-er Kotha');
    const card = el('div', 'cp-card');
    const head = el('div', 'cp-head');
    const left = el('div');
    this.title = el('h2', 'cp-title');
    this.sub = el('div', 'cp-sub');
    left.append(this.title, this.sub);
    const close = el('button', 'cp-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.hide());
    head.append(left, close);
    this.list = el('div', 'cp-list');
    card.append(head, this.list);
    this.element.append(card);
    (opts.parent ?? document.body).append(this.element);
    this.refresh();
  }

  get visible(): boolean {
    return !this.element.hidden;
  }

  show(): void {
    this.refresh();
    this.element.hidden = false;
  }

  hide(): void {
    if (this.element.hidden) return;
    this.element.hidden = true;
    this.opts.onClose?.();
  }

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.refresh();
  }

  refresh(): void {
    const all = this.ach.list();
    const t = pickText(this.lang, 'প্রাণের কথা', 'Pran-er Kotha');
    this.title.textContent = t.secondary ? `${t.primary} · ${t.secondary}` : t.primary;
    this.sub.textContent = `${this.ach.unlocked().length} / ${all.length}`;
    clear(this.list);
    for (const a of all) {
      const pr = this.ach.progress(a.id);
      const done = pr?.unlocked === true;
      const item = el('div', `cp-item${done ? ' done' : ''}`);
      const name = pickText(this.lang, a.bengali, a.english);
      const row = el('div', 'cp-row');
      row.append(el('div', 'cp-name', `${done ? '★ ' : ''}${name.primary}`));
      if (pr && pr.target > 1) row.append(el('div', 'cp-sub', `${pr.current} / ${pr.target}`));
      item.append(row);
      if (name.secondary) item.append(el('div', 'cp-name-2', name.secondary));
      if (this.lang !== 'en') item.append(el('p', 'cp-text', a.description.bn));
      if (this.lang !== 'bn') item.append(el('p', 'cp-text', a.description.en));
      if (pr && pr.target > 1) {
        const bar = el('div', 'cp-bar');
        const fill = el('i');
        fill.style.width = `${Math.round(pr.fraction * 100)}%`;
        bar.append(fill);
        item.append(bar);
      }
      this.list.append(item);
    }
  }

  destroy(): void {
    this.element.remove();
  }
}
