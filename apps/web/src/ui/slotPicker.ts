import './platform.css';
import { BENGALI_FONT } from './fonts';
import {
  ALL_SLOTS,
  defaultSlotName,
  formatPlayTime,
  type SlotStore,
  type SlotSummary,
} from '../game/saveSlots';

export interface SlotPickerDeps {
  store: SlotStore;
  save(slot: string, name: string): Promise<string>;
  load(slot: string): Promise<string>;
  remove(slot: string): void;
}

/** Save / Load screen with three manual slots and the autosave slot (opened from the pause menu). */
export class SlotPicker {
  private readonly root = document.createElement('div');
  private open_ = false;
  private message = '';
  private armed: string | null = null;
  private armTimer = 0;

  constructor(private readonly deps: SlotPickerDeps) {
    this.root.id = 'slot-picker';
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    document.body.appendChild(this.root);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.open_) this.close();
    });
  }

  get isOpen(): boolean {
    return this.open_;
  }

  show(): void {
    this.message = '';
    this.open_ = true;
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    this.open_ = false;
    this.root.hidden = true;
  }

  private render(): void {
    this.root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'card';
    const h = document.createElement('h3');
    h.textContent = 'সেভ ও লোড · Save & Load';
    const sub = document.createElement('p');
    sub.className = 'sub';
    sub.textContent =
      'তিনটি স্লট, আর অটোসেভ আলাদা · Three slots; autosave keeps its own slot and is never overwritten by hand';
    card.append(h, sub);
    for (const slot of ALL_SLOTS) card.append(this.row(this.deps.store.summary(slot)));
    const msg = document.createElement('div');
    msg.className = 'msg';
    msg.textContent = this.message;
    const close = document.createElement('button');
    close.textContent = 'বন্ধ · Close';
    close.addEventListener('click', () => this.close());
    card.append(msg, close);
    this.root.append(card);
  }

  private row(s: SlotSummary): HTMLElement {
    const row = document.createElement('div');
    row.className = 'slot';
    const thumb = document.createElement('div');
    thumb.className = 'thumb';
    if (s.thumb) thumb.style.backgroundImage = `url("${s.thumb}")`;
    else thumb.textContent = s.empty ? 'খালি · Empty' : 'ছবি নেই · no picture';
    const body = document.createElement('div');

    const name = document.createElement('input');
    name.className = 'name';
    name.maxLength = 24;
    name.value = s.empty ? defaultSlotName(s.slot) : s.name;
    name.disabled = s.auto;
    name.setAttribute('aria-label', 'Save name');
    name.addEventListener('keydown', (e) => e.stopPropagation()); // typing must not trigger game keys

    const info = document.createElement('div');
    info.className = 'info';
    info.textContent = s.empty
      ? 'কিছু সেভ করা নেই · Nothing saved here yet'
      : [
          new Date(s.savedAt).toLocaleString(),
          formatPlayTime(s.playSeconds),
          `₹${s.money}`,
          `${s.missionsDone} missions`,
          ...(s.level !== undefined ? [`Lv ${s.level}`] : []),
        ].join(' · ');

    const btns = document.createElement('div');
    btns.className = 'btns';
    const save = document.createElement('button');
    save.textContent = 'সেভ · Save';
    save.disabled = s.auto;
    save.addEventListener('click', () => void this.act(() => this.deps.save(s.slot, name.value)));
    const load = document.createElement('button');
    load.textContent = 'লোড · Load';
    load.disabled = s.empty;
    load.addEventListener('click', () => void this.act(() => this.deps.load(s.slot), true));
    const del = document.createElement('button');
    del.className = 'danger' + (this.armed === s.slot ? ' armed' : '');
    del.textContent = this.armed === s.slot ? 'নিশ্চিত? · Really delete?' : 'মুছুন · Delete';
    del.disabled = s.empty;
    del.addEventListener('click', () => {
      if (this.armed === s.slot) {
        window.clearTimeout(this.armTimer);
        this.armed = null;
        this.deps.remove(s.slot);
        this.message = `${s.name} মুছে গেছে · deleted`;
        this.render();
      } else {
        this.armed = s.slot;
        window.clearTimeout(this.armTimer);
        this.armTimer = window.setTimeout(() => {
          this.armed = null;
          if (this.open_) this.render();
        }, 3500);
        this.render();
      }
    });
    btns.append(save, load, del);
    body.append(name, info, btns);
    row.append(thumb, body);
    return row;
  }

  private async act(fn: () => Promise<string>, closeAfter = false): Promise<void> {
    try {
      this.message = await fn();
    } catch (e) {
      this.message = String(e);
    }
    if (closeAfter) this.close();
    else if (this.open_) this.render();
  }
}
