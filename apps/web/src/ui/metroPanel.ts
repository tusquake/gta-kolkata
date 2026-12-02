import { METRO_STATIONS } from '../metro/metroData';
import { BENGALI_FONT } from './fonts';

/** Destination picker shown at a metro entrance (works with mouse and touch). */
export class MetroPanel {
  private readonly root = document.createElement('div');
  private open_ = false;

  constructor() {
    this.root.id = 'metro-panel';
    this.root.hidden = true;
    this.root.style.cssText = `position:fixed;inset:0;display:grid;place-items:center;background:rgba(8,10,16,.6);z-index:45;font-family:${BENGALI_FONT}`;
    document.body.appendChild(this.root);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.close());
  }

  get isOpen(): boolean {
    return this.open_;
  }

  /** Lists every station except the current one; `onPick` gets the chosen station id. */
  show(currentId: string, onPick: (id: string) => void): void {
    this.root.innerHTML = '';
    const panel = document.createElement('div');
    panel.style.cssText =
      'background:#151a26;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:18px 22px;min-width:300px;max-width:92vw;color:#f4f1e8;text-align:center';
    const h = document.createElement('h3');
    h.style.cssText = 'margin:0 0 4px;color:#7fb4ff;font-size:22px';
    h.textContent = 'কলকাতা মেট্রো';
    const sub = document.createElement('div');
    sub.style.cssText = 'opacity:.75;font-size:13px;margin-bottom:12px';
    sub.textContent = 'Kolkata Metro: pick your destination';
    panel.append(h, sub);
    for (const s of METRO_STATIONS) {
      if (s.id === currentId) continue;
      const b = document.createElement('button');
      b.style.cssText =
        'display:block;width:100%;margin:5px 0;padding:10px 14px;border:0;border-radius:8px;background:#2a3350;color:#f4f1e8;font-size:15px;cursor:pointer;font-family:inherit';
      b.textContent = `${s.bengali} · ${s.english}`;
      b.addEventListener('click', () => {
        this.close();
        onPick(s.id);
      });
      panel.append(b);
    }
    const close = document.createElement('button');
    close.style.cssText =
      'margin-top:8px;padding:8px 14px;border:0;border-radius:8px;background:transparent;color:#aaa;cursor:pointer;font-family:inherit';
    close.textContent = 'Esc · বন্ধ করো / Close';
    close.addEventListener('click', () => this.close());
    panel.append(close);
    this.root.append(panel);
    this.root.hidden = false;
    this.open_ = true;
  }

  close(): void {
    this.root.hidden = true;
    this.open_ = false;
  }
}
