import { FOODS, FOOD_BY_ID, FOOD_TRAIL_TARGET, isAvailable, type FoodItem } from './foods';
import { StaminaState, type Activity } from './StaminaState';
import { seasonOfDay, type SeasonId } from '../calendar/seasons';
import {
  STORAGE_PREFIX,
  defaultStorage,
  isNum,
  isObj,
  knownStrings,
  readJson,
  writeJson,
  type KV,
} from '../storage';

export interface Wallet {
  getMoney(): number;
  /** Deducts the amount; returns false if it could not be paid. */
  spend(amount: number): boolean;
}

export type EatResult =
  | {
      ok: true;
      food: FoodItem;
      price: number;
      staminaRestored: number;
      firstTime: boolean;
      trailCount: number;
    }
  | { ok: false; reason: 'unknown-food' | 'unavailable' | 'no-money' };

export interface FoodSystemOptions {
  wallet?: Wallet;
  storage?: KV;
  /** Called the first time a given food is eaten. */
  onFirstEat?: (food: FoodItem, trailCount: number) => void;
  /** Called when the 15th distinct food is eaten. */
  onTrailComplete?: () => void;
}

export const FOOD_STORAGE_KEY = `${STORAGE_PREFIX}food`;

export class FoodSystem {
  readonly stamina: StaminaState;
  private readonly eaten = new Set<string>();
  private readonly wallet: Wallet | undefined;
  private readonly storage: KV | undefined;
  private readonly opts: FoodSystemOptions;

  constructor(opts: FoodSystemOptions = {}) {
    this.opts = opts;
    this.wallet = opts.wallet;
    this.storage = opts.storage ?? defaultStorage();
    this.stamina = new StaminaState(100);
    this.load();
  }

  /** Distinct foods eaten so far (copy). */
  get foodsEaten(): ReadonlySet<string> {
    return new Set(this.eaten);
  }

  get trailCount(): number {
    return this.eaten.size;
  }

  trailComplete(): boolean {
    return this.eaten.size >= FOOD_TRAIL_TARGET;
  }

  availableFoods(season: SeasonId): FoodItem[] {
    return FOODS.filter((f) => isAvailable(f, season));
  }

  /** Applies the stamina rate of the player's current activity. */
  update(dt: number, activity: Activity): void {
    this.stamina.update(dt, activity);
  }

  /**
   * Buys and eats a food on in-game day `nowDay` (1..365; used for seasonal availability).
   * Without a wallet, food is free.
   */
  eat(foodId: string, nowDay: number): EatResult {
    const food = FOOD_BY_ID[foodId];
    if (!food) return { ok: false, reason: 'unknown-food' };
    if (!isAvailable(food, seasonOfDay(nowDay))) return { ok: false, reason: 'unavailable' };
    if (this.wallet) {
      if (this.wallet.getMoney() < food.price || !this.wallet.spend(food.price)) {
        return { ok: false, reason: 'no-money' };
      }
    }
    const before = this.stamina.value;
    this.stamina.restore(food.stamina);
    const firstTime = !this.eaten.has(food.id);
    this.eaten.add(food.id);
    if (firstTime) {
      this.opts.onFirstEat?.(food, this.eaten.size);
      if (this.eaten.size === FOOD_TRAIL_TARGET) this.opts.onTrailComplete?.();
    }
    this.save();
    return {
      ok: true,
      food,
      price: food.price,
      staminaRestored: this.stamina.value - before,
      firstTime,
      trailCount: this.eaten.size,
    };
  }

  save(): boolean {
    return writeJson(this.storage, FOOD_STORAGE_KEY, {
      version: 1,
      stamina: this.stamina.value,
      eaten: [...this.eaten],
    });
  }

  private load(): void {
    const raw = readJson(this.storage, FOOD_STORAGE_KEY);
    if (!isObj(raw) || raw.version !== 1) return;
    for (const id of knownStrings(raw.eaten, new Set(FOODS.map((f) => f.id)))) this.eaten.add(id);
    if (isNum(raw.stamina)) this.stamina.set(raw.stamina);
  }
}
