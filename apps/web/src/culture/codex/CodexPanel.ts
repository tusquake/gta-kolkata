import { BENGALI_FONT } from '../../ui/fonts';
import '../panel.css';
import './codexPanel.css';
import { clear, el } from '../dom';
import { pickText, type Lang } from '../types';
import { CARD_KINDS, type CardKind, type CodexCard } from './cardTypes';
import type { Codex } from './Codex';

const TAB_LABELS: Record<CardKind, { bn: string; en: string }> = {
  landmark: { bn: 'জায়গা', en: 'Places' },
  food: { bn: 'খাবার', en: 'Food' },
  festival: { bn: 'উৎসব', en: 'Festivals' },
  transport: { bn: 'যানবাহন', en: 'Transport' },
  adda: { bn: 'আড্ডা ও বই', en: 'Adda & Books' },
  culture: { bn: 'মনীষী', en: 'People' },
};

export interface CodexPanelOptions {
  parent?: HTMLElement;
  lang?: Lang;
  onClose?: () => void;
}

/** DOM panel for Kolkata Kothakata. Unlocked cards show text; locked cards show a hint only. */
export class CodexPanel {
  readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly tabs: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly title: HTMLElement;
  private kind: CardKind = 'landmark';
  private lang: Lang;

  constructor(
    private readonly codex: Codex,
    private readonly opts: CodexPanelOptions = {},
  ) {
    this.lang = opts.lang ?? 'both';
    this.element = el('div', 'culture-panel codex-panel');
    this.element.hidden = true;
    this.element.style.fontFamily = BENGALI_FONT;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Kolkata Kothakata');
    const card = el('div', 'cp-card');
    const head = el('div', 'cp-head');
    const left = el('div');
    this.title = el('h2', 'cp-title');
    this.sub = el('div', 'cp-sub');
    left.append(this.title, this.sub);
    const right = el('div', 'cp-lang');
    for (const l of ['bn', 'en', 'both'] as Lang[]) {
      const b = el('button', 'cp-btn', l === 'bn' ? 'বাং' : l === 'en' ? 'EN' : 'বাং+EN');
      b.type = 'button';
      b.addEventListener('click', () => this.setLanguage(l));
      right.append(b);
    }
    const close = el('button', 'cp-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.hide());
    right.append(close);
    head.append(left, right);
    this.tabs = el('div', 'cp-tabs');
    this.list = el('div', 'cp-list');
    card.append(head, this.tabs, this.list);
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

  setKind(kind: CardKind): void {
    this.kind = kind;
    this.refresh();
  }

  /** Re-renders from current codex state. */
  refresh(): void {
    const p = this.codex.progress();
    const t = pickText(this.lang, 'কলকাতার কথকতা', 'Kolkata Kothakata');
    this.title.textContent = t.secondary ? `${t.primary} · ${t.secondary}` : t.primary;
    this.sub.textContent = `${p.unlocked} / ${p.total}`;
    clear(this.tabs);
    for (const k of CARD_KINDS) {
      const kp = p.byKind[k];
      const label = pickText(this.lang, TAB_LABELS[k].bn, TAB_LABELS[k].en);
      const b = el(
        'button',
        `cp-tab${k === this.kind ? ' active' : ''}`,
        `${label.primary} ${kp.unlocked}/${kp.total}`,
      );
      b.type = 'button';
      b.addEventListener('click', () => this.setKind(k));
      this.tabs.append(b);
    }
    clear(this.list);
    for (const c of this.codex.cards(this.kind)) this.list.append(this.renderCard(c));
  }

  private renderCard(c: CodexCard): HTMLElement {
    const open = this.codex.isUnlocked(c.id);
    const item = el('div', `cp-item${open ? '' : ' locked'}`);
    if (!open) {
      item.append(
        el('div', 'cp-name', '???'),
        el('div', 'cp-text', this.lang === 'en' ? 'Discover this to unlock.' : 'খুঁজে পেলে খুলবে।'),
      );
      return item;
    }
    const name = pickText(this.lang, c.bengali, c.english);
    item.append(el('div', 'cp-name', name.primary));
    if (name.secondary) item.append(el('div', 'cp-name-2', name.secondary));
    if (this.lang !== 'en') item.append(el('p', 'cp-text', c.summary.bn));
    if (this.lang !== 'bn') item.append(el('p', 'cp-text', c.summary.en));
    if (c.tags.length) item.append(el('div', 'tags', c.tags.map((x) => `#${x}`).join(' ')));
    return item;
  }

  destroy(): void {
    this.element.remove();
  }
}
