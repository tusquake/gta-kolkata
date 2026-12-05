import { Achievements } from '../culture/achievements/Achievements';
import { AchievementsPanel } from '../culture/achievements/AchievementsPanel';
import { Codex } from '../culture/codex/Codex';
import { CodexPanel } from '../culture/codex/CodexPanel';
import { GameCalendar } from '../culture/calendar/GameCalendar';
import { FOOD_BY_ID } from '../culture/food/foods';
import { FoodSystem, type Wallet } from '../culture/food/FoodSystem';
import { STAMINA_RATES, type Activity } from '../culture/food/StaminaState';
import { Shop } from '../culture/shop/Shop';
import { ShopPanel } from '../culture/shop/ShopPanel';
import type { ShopItem } from '../culture/shop/items';
import type { Lang } from '../culture/types';

export type Notify = (title: string, sub: string, kind: 'good' | 'bad' | 'info') => void;

/** Street-food stalls by type (see world/landmarks/streetLife.ts): which dishes each sells. */
const STALL_FOODS: Record<number, string[]> = {
  0: ['cha-bhar'],
  1: ['rosogolla', 'sandesh', 'mishti-doi', 'jilipi', 'pantua'],
  2: ['fuchka'],
  3: ['jhalmuri', 'ghugni', 'singara', 'telebhaja'],
  5: ['fish-fry'],
};

/** Owns codex, food/stamina, achievements, shop and the in-game calendar, plus their panels. */
export class CultureHub {
  readonly codex: Codex;
  readonly food: FoodSystem;
  readonly achievements: Achievements;
  readonly shop: Shop;
  readonly calendar = new GameCalendar();
  readonly codexPanel: CodexPanel;
  readonly achievementsPanel: AchievementsPanel;
  readonly shopPanel: ShopPanel;
  private lastHour = 0;
  private rainSeconds = 0;
  /** Set by the progression system: stall price multiplier (reputation) and sprint stamina saving. */
  priceFactor = 1;
  staminaSaving = 0;
  /** Shop price multiplier (1 normally, below 1 on halkhata day). */
  shopFactor = 1;

  constructor(
    wallet: Wallet,
    private readonly notify: Notify,
    lang: Lang,
    onOutfit: (item: ShopItem) => void,
    onEat: (foodId: string) => void,
  ) {
    this.achievements = new Achievements({
      onUnlock: (def) => this.notify(`🏅 ${def.bengali}`, def.english, 'good'),
    });
    this.codex = new Codex({});
    this.food = new FoodSystem({
      // Stall prices follow the player's reputation in the neighbourhood (progress/reputation.ts).
      wallet: {
        getMoney: () => wallet.getMoney(),
        spend: (n) => wallet.spend(Math.round(n * this.priceFactor)),
      },
      onFirstEat: (food) =>
        this.notify(food.bengali, `${food.english}: new on your food trail`, 'good'),
    });
    // Halkhata day: the shop charges `shopFactor` of the listed price.
    this.shop = new Shop({
      wallet: {
        getMoney: () => wallet.getMoney() / this.shopFactor,
        spend: (n) => wallet.spend(Math.round(n * this.shopFactor)),
      },
    });
    this.codexPanel = new CodexPanel(this.codex, { lang });
    this.achievementsPanel = new AchievementsPanel(this.achievements, { lang });
    this.shopPanel = new ShopPanel(this.shop, {
      lang,
      getMoney: () => wallet.getMoney(),
      onChange: (item, action) => {
        if (action === 'equip' || action === 'buy') onOutfit(item);
      },
    });
    this.onEat = onEat;
  }

  private readonly onEat: (foodId: string) => void;

  setLanguage(lang: Lang): void {
    this.codexPanel.setLanguage(lang);
    this.achievementsPanel.setLanguage(lang);
    this.shopPanel.setLanguage(lang);
  }

  /** Keeps the calendar in step with the world clock (a new day starts after midnight). */
  syncClock(hour: number): void {
    if (hour < this.lastHour - 12) this.calendar.advanceDays(1);
    this.lastHour = hour;
    this.calendar.setHour(hour);
  }

  update(dt: number, activity: Activity, rain: number): void {
    this.food.update(dt, activity);
    if (this.staminaSaving > 0 && (activity === 'sprinting' || activity === 'running'))
      this.food.stamina.restore(STAMINA_RATES[activity] * dt * this.staminaSaving);
    if (rain > 0.5) {
      this.rainSeconds += dt;
      if (this.rainSeconds >= 60) {
        this.rainSeconds -= 60;
        this.achievements.increment('rainMinutes', 1);
      }
    }
  }

  /** A landmark was found: unlock its codex card and update the explorer counters. */
  onDiscover(id: string, foundSoFar: number): void {
    this.codex.unlock(id);
    this.achievements.setCounter('landmarks', foundSoFar);
  }

  /** Eat at the nearest stall type. Returns false if there is nothing to buy there. */
  eatAt(stallType: number): boolean {
    const menu = STALL_FOODS[stallType];
    if (!menu) return false;
    const season = this.calendar.season();
    const available = new Set(this.food.availableFoods(season).map((f) => f.id));
    const options = menu.filter((id) => available.has(id));
    if (!options.length) return false;
    // Prefer something new for the food trail.
    const pick =
      options.find((id) => !this.food.foodsEaten.has(id)) ??
      options[Math.floor(Math.random() * options.length)]!;
    const r = this.food.eat(pick, this.calendar.now().dayOfYear);
    if (!r.ok) {
      this.notify(
        r.reason === 'no-money' ? 'টাকা নেই' : 'এখন পাওয়া যাচ্ছে না',
        r.reason === 'no-money' ? 'Not enough money for that' : 'Not available right now',
        'bad',
      );
      return true;
    }
    const f = FOOD_BY_ID[pick]!;
    this.notify(
      f.bengali,
      `${f.english} · −₹${Math.round(r.price * this.priceFactor)} · stamina +${Math.round(r.staminaRestored)}`,
      'info',
    );
    this.achievements.setCounter('foods', r.trailCount);
    if (stallType === 0) this.achievements.increment('chai', 1);
    if (stallType === 1) this.achievements.increment('sweets', 1);
    if (stallType === 2) this.achievements.increment('fuchka', 1);
    this.codex.unlock(`food-${pick}`);
    this.onEat(pick);
    return true;
  }
}
