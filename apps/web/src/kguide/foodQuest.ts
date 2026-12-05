/**
 * Street food quests: taste the best of eight Kolkata dishes at their specialist spots. Pure quest
 * state; the controller pays for the dish through the food system and calls `taste`.
 */
import type { Bilingual } from '../culture/types';

export interface FoodQuestDish {
  id: string;
  /** Id in culture/food/foods.ts. */
  foodId: string;
  name: Bilingual;
  /** Landmark (world/landmarkSites) whose surroundings serve it. */
  spotId: string;
  tip: Bilingual;
}

const d = (
  id: string,
  foodId: string,
  bn: string,
  en: string,
  spotId: string,
  tipBn: string,
  tipEn: string,
): FoodQuestDish => ({
  id,
  foodId,
  name: { bn, en },
  spotId,
  tip: { bn: tipBn, en: tipEn },
});

export const FOOD_QUEST: readonly FoodQuestDish[] = [
  d(
    'jhalmuri',
    'jhalmuri',
    'ঝালমুড়ি',
    'Jhalmuri',
    'shahid-minar',
    'মুড়ি, সর্ষের তেল আর ঝাল।',
    'Puffed rice, mustard oil and spice.',
  ),
  d(
    'phuchka',
    'fuchka',
    'ফুচকা',
    'Phuchka',
    'victoria-memorial',
    'তেঁতুল জলে ভরা কুড়মুড়ে পুরি।',
    'Crisp shells full of tangy tamarind water.',
  ),
  d(
    'kathi-roll',
    'kathi-roll',
    'কাঠি রোল',
    'Kathi roll',
    'hogg-market',
    'পরোটায় মোড়া কাবাব।',
    'Kebab wrapped in paratha.',
  ),
  d(
    'mishti-doi',
    'mishti-doi',
    'মিষ্টি দই',
    'Mishti doi',
    'gariahat-crossing',
    'মাটির ভাঁড়ে মিষ্টি দই।',
    'Sweet curd set in a clay pot.',
  ),
  d(
    'rosogolla',
    'rosogolla',
    'রসগোল্লা',
    'Rosogolla',
    'shyambazar-crossing',
    'রসে ডোবা ছানার গোল্লা।',
    'Spongy chhena balls in syrup.',
  ),
  d(
    'ghugni',
    'ghugni',
    'ঘুগনি',
    'Ghugni',
    'sealdah-station',
    'মশলাদার মটর, গরম গরম।',
    'Hot, spiced yellow-pea curry.',
  ),
  d(
    'chop',
    'mutton-chop',
    'চপ',
    'Chop',
    'coffee-house',
    'কফি হাউসের আড্ডায় মচমচে চপ।',
    'A crisp chop to go with adda.',
  ),
  d(
    'cha',
    'cha-bhar',
    'চা',
    'Cha',
    'princep-ghat',
    'নদীর হাওয়ায় ভাঁড়ের চা।',
    'Cha in a clay cup by the river breeze.',
  ),
];

export const FOODIE_ACHIEVEMENT = 'foodie-of-kolkata';
export const FOODIE_REWARD_RUPEES = 800;
export const FOODIE_REWARD_XP = 120;

export class FoodQuest {
  private readonly done = new Set<string>();
  rewarded = false;

  get count(): number {
    return this.done.size;
  }

  get total(): number {
    return FOOD_QUEST.length;
  }

  get complete(): boolean {
    return this.done.size >= FOOD_QUEST.length;
  }

  has(id: string): boolean {
    return this.done.has(id);
  }

  /** Records a tasting; true only the first time. */
  taste(id: string): boolean {
    if (this.done.has(id) || !FOOD_QUEST.some((x) => x.id === id)) return false;
    this.done.add(id);
    return true;
  }

  /** Dishes not yet tasted whose spot lies within `radius(spotId)` of (x, z). */
  candidatesAt(
    x: number,
    z: number,
    spotOf: (spotId: string) => { x: number; z: number; radius: number } | undefined,
  ): FoodQuestDish[] {
    const out: FoodQuestDish[] = [];
    for (const q of FOOD_QUEST) {
      if (this.done.has(q.id)) continue;
      const s = spotOf(q.spotId);
      if (s && Math.hypot(s.x - x, s.z - z) <= s.radius) out.push(q);
    }
    return out;
  }

  /** Claims the final reward once when everything has been tasted. */
  claim(): boolean {
    if (!this.complete || this.rewarded) return false;
    this.rewarded = true;
    return true;
  }

  toJSON(): { done: string[]; rewarded: boolean } {
    return { done: [...this.done], rewarded: this.rewarded };
  }

  restore(raw: unknown): void {
    if (typeof raw !== 'object' || raw === null) return;
    const r = raw as { done?: unknown; rewarded?: unknown };
    this.done.clear();
    if (Array.isArray(r.done))
      for (const id of r.done)
        if (typeof id === 'string' && FOOD_QUEST.some((x) => x.id === id)) this.done.add(id);
    this.rewarded = r.rewarded === true;
  }
}
