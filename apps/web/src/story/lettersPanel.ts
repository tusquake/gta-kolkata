// Parchment-style DOM panel for Thakuma's letters. All text goes through textContent.
import './letters.css';
import { BENGALI_FONT } from '../ui/fonts';
import { LETTER_SIGNOFF, type Letter } from './lettersData';
import type { Letters } from './letters';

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

export class LetterPanel {
  private readonly root = el('div', 'lt-panel');
  private readonly tabs = el('div', 'lt-tabs');
  private readonly page = el('div', 'lt-page');
  private opened = false;
  private current: string | null = null;

  constructor(
    private readonly letters: Letters,
    parent: HTMLElement = document.body,
  ) {
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Thakuma’s Chithi');
    const close = el('button', 'lt-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.close());
    this.root.append(close, this.tabs, this.page);
    parent.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.opened;
  }

  /** Open the panel, optionally at a specific unlocked chapter's letter. */
  open(chapterId?: string): void {
    this.opened = true;
    this.root.hidden = false;
    const unlocked = this.letters.unlocked();
    const first = unlocked[unlocked.length - 1];
    this.current =
      chapterId && this.letters.isUnlocked(chapterId) ? chapterId : (first?.chapterId ?? null);
    this.render();
  }

  close(): void {
    this.opened = false;
    this.root.hidden = true;
  }

  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }

  destroy(): void {
    this.root.remove();
  }

  private render(): void {
    this.tabs.replaceChildren();
    for (const l of this.letters.unlocked()) {
      const unread = !this.letters.isRead(l.chapterId);
      const b = el(
        'button',
        l.chapterId === this.current ? 'lt-tab lt-on' : 'lt-tab',
        l.titleBengali,
      );
      b.type = 'button';
      b.title = l.titleEnglish;
      if (unread && l.chapterId !== this.current) b.classList.add('lt-unread');
      b.addEventListener('click', () => {
        this.current = l.chapterId;
        this.render();
      });
      this.tabs.append(b);
    }
    this.page.replaceChildren();
    const letter = this.current ? this.letters.get(this.current) : null;
    if (!letter) {
      this.page.append(el('p', 'lt-empty', 'Thakuma’s letters will arrive as your story goes on.'));
      return;
    }
    this.letters.markRead(letter.chapterId);
    this.page.append(...this.letterNodes(letter));
  }

  private letterNodes(l: Letter): HTMLElement[] {
    return [
      el('h2', 'lt-title', l.titleBengali),
      el('div', 'lt-subtitle', `${l.titleRomanised} · ${l.titleEnglish}`),
      el('p', 'lt-bn', l.bengali),
      el('p', 'lt-rom', l.romanised),
      el('p', 'lt-en', l.english),
      el('p', 'lt-sign', LETTER_SIGNOFF.bengali),
      el('div', 'lt-sign-en', `${LETTER_SIGNOFF.romanised} · ${LETTER_SIGNOFF.english}`),
    ];
  }
}
