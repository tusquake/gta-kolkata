import type { Bi } from '../activities/common';
import { BENGALI_FONT } from './fonts';
import './phonePanel.css';

export type PhoneTab = 'contacts' | 'map' | 'travel' | 'gigs' | 'props';

export interface PhoneModel {
  money: number;
  contacts: { id: string; name: Bi; role: string }[];
  travel: {
    blocked: Bi | null;
    items: { id: string; name: Bi; kind: 'landmark' | 'metro'; distance: number; fare: number }[];
  };
  /** Breakdown tow service (shown at the top of the Travel tab). */
  tow?: { enabled: boolean; fare: number; reason: string; status: string };
  gigs: {
    id: 'taxi' | 'delivery';
    title: Bi;
    on: boolean;
    canToggle: boolean;
    hint: Bi;
    status: string;
    stats: string;
  }[];
  races: { id: string; name: Bi; best: string; medal: string; length: number }[];
  props: {
    id: string;
    name: Bi;
    hood: Bi;
    kind: 'flat' | 'stall';
    price: number;
    income: number;
    owned: boolean;
    pending: number;
    near: boolean;
    canRest: boolean;
  }[];
}

export interface PhoneHooks {
  model(): PhoneModel;
  /** Handles a button; returns a short message for the note line. */
  act(action: string, id?: string): string;
}

const TABS: { id: PhoneTab; label: string }[] = [
  { id: 'contacts', label: 'যোগাযোগ · Contacts' },
  { id: 'map', label: 'মানচিত্র · Map' },
  { id: 'travel', label: 'যাত্রা · Travel' },
  { id: 'gigs', label: 'কাজ · Gigs' },
  { id: 'props', label: 'সম্পত্তি · Homes' },
];

const bi = (b: Bi): string => `${b.bn} · ${b.en}`;
const inr = (n: number): string => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** The phone (key 2): contacts, map, quick travel, gigs and properties. */
export class PhonePanel {
  private readonly root = document.createElement('div');
  private open_ = false;
  private tab: PhoneTab = 'contacts';
  private note = '';

  constructor(private readonly hooks: PhoneHooks) {
    this.root.id = 'phone';
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    document.body.appendChild(this.root);
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === this.root) return this.close();
      const btn = t.closest('button') as HTMLButtonElement | null;
      if (!btn || btn.disabled) return;
      if (btn.dataset['tab']) {
        this.tab = btn.dataset['tab'] as PhoneTab;
        this.note = '';
        this.render();
      } else if (btn.dataset['close']) this.close();
      else if (btn.dataset['a']) {
        const action = btn.dataset['a'];
        this.note = this.hooks.act(action, btn.dataset['id']);
        if (action === 'map' || action === 'travel') this.close();
        else this.render();
      }
    });
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.open_ && this.close());
  }

  get isOpen(): boolean {
    return this.open_;
  }

  toggle(): void {
    if (this.open_) this.close();
    else this.show();
  }

  show(tab?: PhoneTab): void {
    if (tab) this.tab = tab;
    this.open_ = true;
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    this.open_ = false;
    this.root.hidden = true;
  }

  /** Re-draws while open (live timers, distances). */
  refresh(): void {
    if (this.open_) this.render();
  }

  private render(): void {
    const m = this.hooks.model();
    const tabs = TABS.map(
      (t) =>
        `<button data-tab="${t.id}" class="${t.id === this.tab ? 'on' : ''}">${t.label}</button>`,
    ).join('');
    let body = '';
    if (this.tab === 'contacts') {
      body = m.contacts
        .map(
          (c) =>
            `<div class="ph-row"><div class="grow">${bi(c.name)}<small>${c.role}</small></div><button data-a="call" data-id="${c.id}">📞 ডাকো · Call</button></div>`,
        )
        .join('');
    } else if (this.tab === 'map') {
      body = `<div class="ph-row"><div class="grow">শহরের মানচিত্র<small>City map: landmarks, fuel, races, homes</small></div><button data-a="map">খোলো · Open</button></div>`;
    } else if (this.tab === 'travel') {
      body =
        (m.travel.blocked ? `<div class="ph-warn">⚠ ${bi(m.travel.blocked)}</div>` : '') +
        (m.tow
          ? `<div class="ph-row"><div class="grow">🛻 টো ট্রাক · Tow truck<small>${m.tow.status || m.tow.reason || 'Breakdown? A truck tows you to the nearest garage or pump'} · ${inr(m.tow.fare)}</small></div><button data-a="tow" ${m.tow.enabled ? '' : 'disabled'}>ডাকো · Tow</button></div>`
          : '') +
        `<div class="ph-row"><div class="grow"><small>ট্যাক্সি ভাড়া দিয়ে আবিষ্কৃত জায়গা বা মেট্রো স্টেশনে যাও · Pay a fare to jump to a place you have found or a Metro station</small></div></div>` +
        m.travel.items
          .map(
            (d) =>
              `<div class="ph-row"><div class="grow">${d.kind === 'metro' ? '🚇 ' : '📍 '}${bi(d.name)}<small>${Math.round(d.distance)} m · ${inr(d.fare)}</small></div><button data-a="travel" data-id="${d.id}" ${m.travel.blocked || m.money < d.fare ? 'disabled' : ''}>যাও · Go</button></div>`,
          )
          .join('');
    } else if (this.tab === 'gigs') {
      body =
        m.gigs
          .map(
            (g) =>
              `<div class="ph-row"><div class="grow">${bi(g.title)}<small>${g.on ? g.status : bi(g.hint)}</small><small>${g.stats}</small></div><button data-a="${g.id}" ${g.canToggle ? '' : 'disabled'} class="${g.on ? 'alt' : ''}">${g.on ? 'বন্ধ · Off' : 'শুরু · Go on'}</button></div>`,
          )
          .join('') +
        `<div class="ph-row"><div class="grow">রেস চ্যাম্পিয়নশিপ · Street races<small>Drive into a yellow ring on the map to enter</small></div></div>` +
        m.races
          .map(
            (r) =>
              `<div class="ph-row"><div class="grow">${bi(r.name)}<small>${r.medal} ${r.best} · ${Math.round(r.length)} m</small></div><button data-a="raceMark" data-id="${r.id}">📍 মানচিত্র · Map</button></div>`,
          )
          .join('');
    } else {
      body = m.props
        .map((p) => {
          const income = `${inr(p.income)}/day`;
          let btn = '';
          if (!p.owned)
            btn = `<button data-a="buy" data-id="${p.id}" ${m.money < p.price || !p.near ? 'disabled' : ''}>কিনুন · ${inr(p.price)}</button>`;
          else
            btn =
              `<button data-a="collect" data-id="${p.id}" ${p.pending > 0 ? '' : 'disabled'}>ভাড়া · ${inr(p.pending)}</button>` +
              (p.canRest
                ? `<button data-a="sleep" data-id="${p.id}" ${p.near ? '' : 'disabled'}>😴 ঘুম · Sleep</button>`
                : '');
          return `<div class="ph-row"><div class="grow">${p.kind === 'flat' ? '🏠' : '🍵'} ${bi(p.name)}<small>${bi(p.hood)} · ${income}${p.owned ? ' · আপনার · yours' : ''}${p.near ? ' · here' : ''}</small></div>${btn}</div>`;
        })
        .join('');
    }
    this.root.innerHTML = `<div class="ph"><div class="ph-top"><span>📱 ফোন · Phone</span><span>${inr(m.money)}</span></div><div class="ph-tabs">${tabs}</div><div class="ph-body">${body}</div><div class="ph-note">${this.note}</div><button class="ph-close" data-close="1">Esc · বন্ধ · Close</button></div>`;
  }
}
