import { PAINT_COLORS, PAINT_PRICES, VEHICLE_PRICES, paintCost } from '../vehicles/garage';
import { VEHICLE_ARTS, type VehicleArt, type VehicleStyle } from '../vehicles/vehicleStyle';
import { BENGALI_FONT } from './fonts';

export interface GarageHooks {
  money(): number;
  /** The vehicle the player is driving, with its current look, or null. */
  current(): { name: string; style: VehicleStyle } | null;
  /** Vehicle types the player already owns (ids). */
  owned(): string[];
  /** Pay for and apply a new look to the current vehicle; returns a message. */
  apply(style: VehicleStyle): string;
  /** Buy a new vehicle type; it appears at the stand. Returns a message. */
  buy(specId: string): string;
}

const ART_LABEL: Record<VehicleArt, string> = {
  none: 'None',
  'maa-er-doa': 'মা-এর দোয়া · Maa-er Doa',
  'horn-ok-please': 'Horn OK Please',
  stripes: 'Painted stripes',
  flowers: 'Flowers',
};

/** Garage and paint shop at a taxi stand: customise the vehicle you're in, or buy another type. */
export class GaragePanel {
  private readonly root = document.createElement('div');
  private open_ = false;
  private draft: VehicleStyle | null = null;

  constructor(private readonly hooks: GarageHooks) {
    this.root.id = 'garage-panel';
    this.root.hidden = true;
    this.root.style.cssText = `position:fixed;inset:0;display:grid;place-items:center;background:rgba(8,10,16,.65);z-index:46;font-family:${BENGALI_FONT}`;
    document.body.appendChild(this.root);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.close());
  }

  get isOpen(): boolean {
    return this.open_;
  }

  show(): void {
    this.draft = this.hooks.current() ? { ...this.hooks.current()!.style } : null;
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
    this.root.innerHTML = '';
    const card = document.createElement('div');
    card.style.cssText =
      'width:min(560px,94vw);max-height:90vh;overflow:auto;padding:18px 22px;border-radius:14px;background:#151a26;border:1px solid rgba(255,255,255,.14);color:#f4f1e8;font-size:14px';
    const title = document.createElement('h3');
    title.style.cssText = 'margin:0 0 4px;color:#f7c600;font-size:22px';
    title.textContent = 'গ্যারেজ · Garage & Paint Shop';
    const wallet = document.createElement('div');
    wallet.style.cssText = 'opacity:.8;margin-bottom:10px';
    wallet.textContent = `₹${Math.round(h.money()).toLocaleString('en-IN')}`;
    card.append(title, wallet);

    const cur = h.current();
    if (cur && this.draft) {
      const d = this.draft;
      const sec = document.createElement('div');
      sec.innerHTML = '<b></b>';
      (sec.firstChild as HTMLElement).textContent = `Customise: ${cur.name}`;
      card.append(sec);
      const swatches = document.createElement('div');
      swatches.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:8px 0';
      for (const c of PAINT_COLORS) {
        const b = document.createElement('button');
        b.title = c.name;
        b.style.cssText = `width:30px;height:30px;border-radius:50%;border:3px solid ${d.color === c.hex ? '#fff' : 'transparent'};background:#${c.hex.toString(16).padStart(6, '0')};cursor:pointer`;
        b.addEventListener('click', () => {
          d.color = c.hex;
          this.build(message);
        });
        swatches.append(b);
      }
      card.append(swatches);
      const check = (label: string, value: boolean, on: (v: boolean) => void) => {
        const l = document.createElement('label');
        l.style.cssText = 'display:block;margin:4px 0';
        const i = document.createElement('input');
        i.type = 'checkbox';
        i.checked = value;
        i.addEventListener('change', () => {
          on(i.checked);
          this.build(message);
        });
        l.append(i, ` ${label}`);
        return l;
      };
      card.append(
        check(`Marigold garland (₹${PAINT_PRICES.garland})`, d.garland, (v) => (d.garland = v)),
        check(`Brass bell (₹${PAINT_PRICES.bell})`, d.bell, (v) => (d.bell = v)),
      );
      const art = document.createElement('select');
      art.style.cssText =
        'margin:6px 0;padding:4px 8px;background:#2a3350;color:#f4f1e8;border:0;border-radius:6px';
      for (const a of VEHICLE_ARTS) {
        const o = document.createElement('option');
        o.value = a;
        o.textContent = `${ART_LABEL[a]} (₹${PAINT_PRICES.art[a]})`;
        art.append(o);
      }
      art.value = d.art ?? 'none';
      art.addEventListener('change', () => {
        d.art = art.value as VehicleArt;
        this.build(message);
      });
      card.append(art);
      const cost = paintCost(cur.style, d);
      const apply = button(`Apply · ₹${cost}`, () => this.build(h.apply({ ...d })));
      apply.disabled = cost === 0 || cost > h.money();
      card.append(apply);
    } else {
      const p = document.createElement('p');
      p.style.opacity = '.75';
      p.textContent = 'Get into a vehicle first to repaint it, add a garland, a bell or lorry art.';
      card.append(p);
    }

    const buyTitle = document.createElement('div');
    buyTitle.style.cssText = 'margin-top:14px';
    buyTitle.innerHTML = '<b>Buy a vehicle (it appears at the stand)</b>';
    card.append(buyTitle);
    const owned = new Set(h.owned());
    for (const [id, price] of Object.entries(VEHICLE_PRICES).sort((a, b) => a[1] - b[1])) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;margin:4px 0';
      const name = document.createElement('span');
      name.textContent = `${id} · ₹${price.toLocaleString('en-IN')}`;
      const b = button(owned.has(id) ? 'Owned' : 'Buy', () => this.build(h.buy(id)));
      b.disabled = owned.has(id) || price > h.money();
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
