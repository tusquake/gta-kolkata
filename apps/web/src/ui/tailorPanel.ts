import type { OutfitRow } from '../people/outfits';
import { BENGALI_FONT } from './fonts';

export interface TailorHooks {
  money(): number;
  rows(): OutfitRow[];
  /** Buys an outfit you do not own, or wears one you do; returns a message. */
  act(id: string): string;
}

/** The tailor's panel: ten outfits with prices; buy one, then wear any outfit you own. */
export class TailorPanel {
  private readonly root = document.createElement('div');
  private open_ = false;

  constructor(private readonly hooks: TailorHooks) {
    this.root.id = 'tailor-panel';
    this.root.hidden = true;
    this.root.style.cssText = `position:fixed;inset:0;display:grid;place-items:center;background:rgba(8,10,16,.65);z-index:46;font-family:${BENGALI_FONT}`;
    document.body.appendChild(this.root);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.close());
  }

  get isOpen(): boolean {
    return this.open_;
  }

  show(): void {
    this.build('');
    this.root.hidden = false;
    this.open_ = true;
  }

  close(): void {
    this.root.hidden = true;
    this.open_ = false;
  }

  private build(message: string): void {
    const h = this.hooks;
    this.root.replaceChildren();
    const card = document.createElement('div');
    card.style.cssText =
      'width:min(560px,94vw);max-height:90vh;overflow:auto;padding:18px 22px;border-radius:14px;background:#151a26;border:1px solid rgba(255,255,255,.14);color:#f4f1e8;font-size:14px';
    const title = document.createElement('h3');
    title.style.cssText = 'margin:0 0 4px;color:#f7c600;font-size:22px';
    title.textContent = 'দর্জি · Tailor';
    const wallet = document.createElement('div');
    wallet.style.cssText = 'opacity:.8;margin-bottom:10px';
    wallet.textContent = `₹${Math.round(h.money()).toLocaleString('en-IN')} · a good name in the neighbourhood lowers the price`;
    card.append(title, wallet);
    for (const r of h.rows()) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;gap:10px;margin:5px 0';
      const name = document.createElement('span');
      name.textContent = `${r.bn} · ${r.en}${r.owned ? '' : ` · ₹${r.price.toLocaleString('en-IN')}`}`;
      const b = button(r.equipped ? 'Wearing' : r.owned ? 'Wear' : 'Buy', () =>
        this.build(h.act(r.id)),
      );
      b.disabled = r.equipped || (!r.owned && r.price > h.money());
      row.append(name, b);
      card.append(row);
    }
    if (message) {
      const m = document.createElement('div');
      m.style.cssText = 'margin-top:10px;color:#7dff9a';
      m.textContent = message;
      card.append(m);
    }
    card.append(button('Esc · বন্ধ করো / Close', () => this.close()));
    this.root.append(card);
  }
}

function button(text: string, on: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = text;
  b.style.cssText =
    'padding:6px 12px;border:0;border-radius:6px;background:#f7c600;color:#1b1b1b;font-weight:700;cursor:pointer;margin-top:6px;font-family:inherit';
  b.addEventListener('click', on);
  return b;
}
