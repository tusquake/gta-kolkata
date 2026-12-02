import {
  DEFAULT_OUTFIT,
  DEFAULT_OWNED,
  SHOP_ITEMS,
  SHOP_ITEM_BY_ID,
  type ShopItem,
  type ShopSlot,
} from './items';
import type { Wallet } from '../food/FoodSystem';
import {
  STORAGE_PREFIX,
  defaultStorage,
  isObj,
  knownStrings,
  readJson,
  writeJson,
  type KV,
} from '../storage';

export const SHOP_STORAGE_KEY = `${STORAGE_PREFIX}shop`;

export type BuyResult =
  | { ok: true; item: ShopItem }
  | { ok: false; reason: 'unknown-item' | 'already-owned' | 'no-money' };

export type EquipResult =
  | { ok: true; item: ShopItem }
  | { ok: false; reason: 'unknown-item' | 'not-owned' };

export interface ShopOptions {
  wallet: Wallet;
  storage?: KV;
  onChange?: () => void;
}

/** Clothes and accessory shop: wallet callbacks, owned/equipped sets, persistence. */
export class Shop {
  private readonly ownedSet = new Set<string>(DEFAULT_OWNED);
  /** Equipped item per slot. 'npc-accessory' items are toggled on/off independently. */
  private readonly equippedSet = new Set<string>([DEFAULT_OUTFIT]);
  private readonly storage: KV | undefined;

  constructor(private readonly opts: ShopOptions) {
    this.storage = opts.storage ?? defaultStorage();
    this.load();
  }

  items(slot?: ShopSlot): ShopItem[] {
    return slot ? SHOP_ITEMS.filter((i) => i.slot === slot) : [...SHOP_ITEMS];
  }

  owned(): ReadonlySet<string> {
    return new Set(this.ownedSet);
  }

  equipped(): ReadonlySet<string> {
    return new Set(this.equippedSet);
  }

  isOwned(id: string): boolean {
    return this.ownedSet.has(id);
  }

  isEquipped(id: string): boolean {
    return this.equippedSet.has(id);
  }

  /** The equipped item in a single-choice slot (outfit/accessory), or undefined. */
  equippedIn(slot: ShopSlot): ShopItem | undefined {
    return SHOP_ITEMS.find((i) => i.slot === slot && this.equippedSet.has(i.id));
  }

  /** Buys an item. Price is deducted through the wallet; free items are owned already. */
  buy(id: string): BuyResult {
    const item = SHOP_ITEM_BY_ID[id];
    if (!item) return { ok: false, reason: 'unknown-item' };
    if (this.ownedSet.has(id)) return { ok: false, reason: 'already-owned' };
    const w = this.opts.wallet;
    if (w.getMoney() < item.price || !w.spend(item.price)) return { ok: false, reason: 'no-money' };
    this.ownedSet.add(id);
    this.changed();
    return { ok: true, item };
  }

  /**
   * Equips an owned item. Outfit and accessory slots hold one item (equipping replaces the
   * previous one); npc-accessory items are simply switched on.
   */
  equip(id: string): EquipResult {
    const item = SHOP_ITEM_BY_ID[id];
    if (!item) return { ok: false, reason: 'unknown-item' };
    if (!this.ownedSet.has(id)) return { ok: false, reason: 'not-owned' };
    if (item.slot !== 'npc-accessory') {
      for (const other of SHOP_ITEMS)
        if (other.slot === item.slot) this.equippedSet.delete(other.id);
    }
    this.equippedSet.add(id);
    this.changed();
    return { ok: true, item };
  }

  /** Removes an equipped item (the outfit slot falls back to the default outfit). */
  unequip(id: string): boolean {
    const item = SHOP_ITEM_BY_ID[id];
    if (!item || !this.equippedSet.has(id)) return false;
    this.equippedSet.delete(id);
    if (item.slot === 'outfit') this.equippedSet.add(DEFAULT_OUTFIT);
    this.changed();
    return true;
  }

  private changed(): void {
    this.save();
    this.opts.onChange?.();
  }

  save(): boolean {
    return writeJson(this.storage, SHOP_STORAGE_KEY, {
      version: 1,
      owned: [...this.ownedSet],
      equipped: [...this.equippedSet],
    });
  }

  private load(): void {
    const raw = readJson(this.storage, SHOP_STORAGE_KEY);
    if (!isObj(raw) || raw.version !== 1) return;
    const known = new Set(SHOP_ITEMS.map((i) => i.id));
    for (const id of knownStrings(raw.owned, known)) this.ownedSet.add(id);
    const eq = knownStrings(raw.equipped, known).filter((id) => this.ownedSet.has(id));
    if (eq.length) {
      this.equippedSet.clear();
      const usedSlots = new Set<ShopSlot>();
      for (const id of eq) {
        const slot = SHOP_ITEM_BY_ID[id]?.slot;
        if (!slot) continue;
        if (slot !== 'npc-accessory') {
          if (usedSlots.has(slot)) continue;
          usedSlots.add(slot);
        }
        this.equippedSet.add(id);
      }
      if (!usedSlots.has('outfit')) this.equippedSet.add(DEFAULT_OUTFIT);
    }
  }
}
