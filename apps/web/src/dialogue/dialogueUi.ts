// DOM-based dialogue UI: subtitle bar plus speech bubbles. All text via textContent.
import './dialogue.css';
import { lineText, type ConversationLanguage } from './language';
import type { DialogueLine } from './types';

export type ScreenPos = () => { x: number; y: number; visible: boolean };

const SUBTITLE_MS = 4000;
const BUBBLE_MS = 3500;
const MAX_QUEUE = 3;

interface Bubble {
  el: HTMLElement;
  pos: ScreenPos;
  expires: number;
}

function el(cls: string, text?: string, tag = 'div'): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class DialogueUi {
  private readonly root: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly bubbles = new Map<string, Bubble>();
  private queue: DialogueLine[] = [];
  private showing: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Language characters speak in; the subtitle and bubbles show it. */
  language: ConversationLanguage = 'bn';

  constructor(root: HTMLElement = document.body) {
    this.root = root;
    this.bar = el('dlg-subtitles');
    root.appendChild(this.bar);
  }

  /** Show a subtitle; queued (max 3 waiting, oldest dropped) if one is already visible. */
  subtitle(line: DialogueLine): void {
    this.queue.push(line);
    while (this.queue.length > MAX_QUEUE) this.queue.shift();
    if (!this.showing) this.next();
  }

  private next(): void {
    const line = this.queue.shift();
    if (!line) return;
    const box = el('dlg-sub');
    const txt = lineText(line, this.language);
    box.append(el('dlg-bn', txt.script), el('dlg-rom', txt.romanised), el('dlg-en', txt.english));
    this.bar.appendChild(box);
    this.showing = box;
    requestAnimationFrame(() => box.classList.add('dlg-show'));
    this.timer = setTimeout(() => {
      box.classList.remove('dlg-show');
      this.timer = setTimeout(() => {
        box.remove();
        this.showing = null;
        this.next();
      }, 300);
    }, SUBTITLE_MS);
  }

  /** Show a speech bubble following a screen position; replaces any bubble with the same id. */
  bubble(id: string, line: DialogueLine, screenPos: ScreenPos): void {
    this.removeBubble(id);
    const b = el('dlg-bubble');
    const txt = lineText(line, this.language);
    b.append(el('dlg-bn', txt.script), el('dlg-rom', txt.romanised));
    this.root.appendChild(b);
    this.bubbles.set(id, { el: b, pos: screenPos, expires: performance.now() + BUBBLE_MS });
    requestAnimationFrame(() => b.classList.add('dlg-show'));
  }

  /** Call once per frame: repositions bubbles and removes expired ones. */
  update(): void {
    const t = performance.now();
    for (const [id, b] of this.bubbles) {
      if (t >= b.expires) {
        this.removeBubble(id);
        continue;
      }
      const p = b.pos();
      b.el.style.visibility = p.visible ? 'visible' : 'hidden';
      b.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    }
  }

  private removeBubble(id: string): void {
    this.bubbles.get(id)?.el.remove();
    this.bubbles.delete(id);
  }

  /** Remove all UI and timers. */
  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    for (const id of [...this.bubbles.keys()]) this.removeBubble(id);
    this.bar.remove();
  }
}
