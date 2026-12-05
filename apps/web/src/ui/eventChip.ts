import { BENGALI_FONT } from './fonts';

export type ChipKind = 'prompt' | 'puja' | 'daily' | 'done';

const BORDER: Record<ChipKind, string> = {
  prompt: '#ffd36b',
  puja: '#ff9d4a',
  daily: '#8fd3ff',
  done: '#7dffb2',
};

/** One small status chip under the top bar: the Puja night timer, the daily challenge or a prompt. */
export class EventChip {
  private readonly root = document.createElement('div');
  private readonly title = document.createElement('div');
  private readonly body = document.createElement('div');
  private readonly foot = document.createElement('div');
  onClick: (() => void) | null = null;

  constructor() {
    this.root.id = 'event-chip';
    this.root.hidden = true;
    this.root.style.cssText = `position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:11;
      max-width:min(440px,calc(100vw - 32px));padding:7px 12px;border-radius:12px;
      background:rgba(14,16,22,.78);border:1px solid #8fd3ff;color:#f3efe4;text-align:center;
      font:600 13px/1.3 ${BENGALI_FONT};box-shadow:0 4px 14px rgba(0,0,0,.5);pointer-events:none`;
    this.title.style.cssText = 'font-size:14px;font-weight:700';
    this.body.style.cssText = 'white-space:pre-line';
    this.foot.style.cssText = 'font-size:12px;opacity:.85';
    this.root.append(this.title, this.body, this.foot);
    this.root.addEventListener('click', () => this.onClick?.());
    document.body.append(this.root);
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  hide(): void {
    this.root.hidden = true;
  }

  /** All text goes through textContent. `lowered` moves the chip below the guide card. */
  show(
    kind: ChipKind,
    title: string,
    body: string,
    foot = '',
    opts: { lowered?: boolean; clickable?: boolean } = {},
  ): void {
    this.root.hidden = false;
    this.root.style.borderColor = BORDER[kind];
    this.root.style.top = opts.lowered ? '118px' : '56px';
    this.root.style.pointerEvents = opts.clickable ? 'auto' : 'none';
    this.root.style.cursor = opts.clickable ? 'pointer' : 'default';
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.body.textContent !== body) this.body.textContent = body;
    if (this.foot.textContent !== foot) this.foot.textContent = foot;
    this.body.hidden = !body;
    this.foot.hidden = !foot;
  }
}
