import { BENGALI_FONT } from '../../ui/fonts';
import '../panel.css';
import { clear, el } from '../dom';
import { pickText, type Lang } from '../types';
import type { Shop } from './Shop';
import type { ShopItem } from './items';

export interface ShopPanelOptions {
  parent?: HTMLElement;
  lang?: Lang;
  /** Shows the wallet balance in the header. */
  getMoney?: () => number;
  onClose?: () => void;
  /** Called after a buy/equip/unequip so the game can update the player model. */
  onChange?: (item: ShopItem, action: 'buy' | 'equip' | 'unequip') => void;
}

/** DOM shop: buy, equip and unequip clothes and NPC accessories. */
export class ShopPanel {
  readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly title: HTMLElement;
  private readonly msg: HTMLElement;
  private lang: Lang;

  constructor(
    private readonly shop: Shop,
    private readonly opts: ShopPanelOptions = {},
  ) {
    this.lang = opts.lang ?? 'both';
    this.element = el('div', 'culture-panel shop-panel');
    this.element.hidden = true;
    this.element.style.fontFamily = BENGALI_FONT;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', 'Shop');
    const card = el('div', 'cp-card');
    const head = el('div', 'cp-head');
    const left = el('div');
    this.title = el('h2', 'cp-title');
    this.sub = el('div', 'cp-sub');
    left.append(this.title, this.sub);
    const close = el('button', 'cp-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.hide());
    head.append(left, close);
    this.msg = el('div', 'cp-sub');
    this.msg.setAttribute('aria-live', 'polite');
    this.list = el('div', 'cp-list');
    card.append(head, this.msg, this.list);
    this.element.append(card);
    (opts.parent ?? document.body).append(this.element);
    this.refresh();
  }

  get visible(): boolean {
    return !this.element.hidden;
  }

  show(): void {
    this.refresh();
    this.element.hidden = false;
  }

  hide(): void {
    if (this.element.hidden) return;
    this.element.hidden = true;
    this.opts.onClose?.();
  }

  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.refresh();
  }

  private say(bn: string, en: string): void {
    this.msg.textContent = this.lang === 'bn' ? bn : this.lang === 'en' ? en : `${bn} / ${en}`;
  }

  refresh(): void {
    const t = pickText(this.lang, 'দোকান', 'Shop');
    this.title.textContent = t.secondary ? `${t.primary} · ${t.secondary}` : t.primary;
    this.sub.textContent = this.opts.getMoney ? `₹${this.opts.getMoney()}` : '';
    clear(this.list);
    for (const item of this.shop.items()) this.list.append(this.renderItem(item));
  }

  private renderItem(item: ShopItem): HTMLElement {
    const owned = this.shop.isOwned(item.id);
    const equipped = this.shop.isEquipped(item.id);
    const row = el('div', `cp-item${equipped ? ' done' : ''}`);
    const top = el('div', 'cp-row');
    const name = pickText(this.lang, item.bengali, item.english);
    const info = el('div');
    info.append(el('div', 'cp-name', name.primary));
    if (name.secondary) info.append(el('div', 'cp-name-2', name.secondary));
    const btn = el('button', 'cp-btn');
    btn.type = 'button';
    if (!owned) {
      btn.textContent = item.price === 0 ? 'Free' : `₹${item.price}`;
      btn.classList.add('primary');
      btn.addEventListener('click', () => {
        const r = this.shop.buy(item.id);
        if (r.ok) {
          this.say('কেনা হয়েছে!', 'Purchased!');
          this.opts.onChange?.(item, 'buy');
        } else if (r.reason === 'no-money') this.say('টাকা কম পড়ছে।', 'Not enough money.');
        this.refresh();
      });
    } else if (!equipped) {
      btn.textContent = this.lang === 'en' ? 'Equip' : 'পরো / নাও';
      btn.addEventListener('click', () => {
        if (this.shop.equip(item.id).ok) this.opts.onChange?.(item, 'equip');
        this.refresh();
      });
    } else {
      btn.textContent = this.lang === 'en' ? 'Remove' : 'খোলো';
      btn.disabled = item.slot === 'outfit' && item.id === 'casual';
      btn.addEventListener('click', () => {
        if (this.shop.unequip(item.id)) this.opts.onChange?.(item, 'unequip');
        this.refresh();
      });
    }
    top.append(info, btn);
    row.append(top);
    if (this.lang !== 'en') row.append(el('p', 'cp-text', item.description.bn));
    if (this.lang !== 'bn') row.append(el('p', 'cp-text', item.description.en));
    return row;
  }

  destroy(): void {
    this.element.remove();
  }
}
