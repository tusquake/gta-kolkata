import { captionText, type CaptionQueue } from './captions';

/** Small, non-intrusive caption strip in the bottom-left corner (inline styles: no CSS file). */
export class CaptionUi {
  private readonly el: HTMLDivElement;
  private shown = -1;

  constructor(private readonly queue: CaptionQueue) {
    this.el = document.createElement('div');
    this.el.className = 'sound-captions';
    this.el.setAttribute('aria-hidden', 'true');
    Object.assign(this.el.style, {
      position: 'fixed',
      left: '14px',
      bottom: '150px',
      display: 'none',
      flexDirection: 'column',
      gap: '3px',
      pointerEvents: 'none',
      zIndex: '40',
      font: '600 13px/1.25 system-ui, sans-serif',
      color: '#f4f1e8',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.appendChild(this.el);
  }

  /** Cheap per frame: re-renders only when the visible set changed. */
  update(now: number): void {
    const list = this.queue.active(now);
    if (this.queue.version === this.shown) return;
    this.shown = this.queue.version;
    this.el.replaceChildren();
    for (const c of list) {
      const row = document.createElement('div');
      row.textContent = captionText(c);
      Object.assign(row.style, {
        background: 'rgba(12,14,20,0.62)',
        padding: '2px 8px',
        borderRadius: '5px',
        width: 'fit-content',
        opacity: c.priority >= 3 ? '1' : '0.85',
      } satisfies Partial<CSSStyleDeclaration>);
      this.el.appendChild(row);
    }
    this.el.style.display = list.length ? 'flex' : 'none';
  }
}
