// DOM panel for the phrasebook. All text goes through textContent.
import './phrasebook.css';
import { BENGALI_FONT } from '../ui/fonts';
import type { PhraseBook, PhraseEntry } from './phrasebook';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class PhraseBookPanel {
  private readonly root = el('div', 'pb-panel');
  private readonly list = el('div', 'pb-list');
  private readonly count = el('div', 'pb-count');
  private readonly search = el('input', 'pb-search');
  private opened = false;

  constructor(
    private readonly book: PhraseBook,
    parent: HTMLElement = document.body,
  ) {
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Kothar Khata');

    const head = el('div', 'pb-head');
    const title = el('div', 'pb-title');
    title.append(
      el('span', 'pb-title-bn', 'কথার খাতা'),
      el('small', 'pb-title-en', 'Kothar Khata'),
    );
    const close = el('button', 'pb-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.close());
    head.append(title, close);

    this.search.type = 'search';
    this.search.placeholder = 'Search / খুঁজুন';
    this.search.addEventListener('input', () => this.refresh());

    this.root.append(head, this.search, this.count, this.list);
    parent.appendChild(this.root);
    this.refresh();
  }

  get isOpen(): boolean {
    return this.opened;
  }

  open(): void {
    this.opened = true;
    this.root.hidden = false;
    this.refresh();
  }

  close(): void {
    this.opened = false;
    this.root.hidden = true;
  }

  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }

  /** Rebuild the list from the book (call after new phrases are heard). */
  refresh(): void {
    const rows = this.book.search(this.search.value);
    this.count.textContent = `${this.book.size} / ${this.book.total}  ·  ${this.book.learnedCount} learned`;
    this.list.replaceChildren();
    if (rows.length === 0) {
      this.list.append(
        el(
          'div',
          'pb-empty',
          this.book.size === 0 ? 'Listen around the city to collect phrases.' : 'No match.',
        ),
      );
      return;
    }
    for (const e of rows) this.list.append(this.row(e));
  }

  destroy(): void {
    this.root.remove();
  }

  private row(e: PhraseEntry): HTMLElement {
    const row = el('div', e.learned ? 'pb-row pb-learned' : 'pb-row');
    const btn = el('button', 'pb-learn', e.learned ? '✓ learned' : 'mark learned');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      this.book.markLearned(e.id, !e.learned);
      this.refresh();
    });
    row.append(
      el('div', 'pb-bn', e.bengali),
      el('div', 'pb-rom', e.romanised),
      el('div', 'pb-en', e.english),
      el('div', 'pb-meta', `heard ${e.count}×`),
      btn,
    );
    return row;
  }
}
