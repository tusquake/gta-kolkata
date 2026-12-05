/**
 * FL06: sound captions (accessibility). Pure throttling and priority logic: which captions are
 * on screen right now. The DOM lives in feel/captionUi.ts.
 */
export type CaptionId =
  | 'horn'
  | 'thunder'
  | 'siren'
  | 'steps-behind'
  | 'tram-bell'
  | 'temple-bell'
  | 'conch'
  | 'ulu'
  | 'crash'
  | 'screech'
  | 'splash';

export interface CaptionDef {
  bn: string;
  en: string;
  /** 1 (background) .. 3 (urgent): a full list drops the lowest first. */
  priority: 1 | 2 | 3;
  /** Seconds before the same caption may show again. */
  cooldown: number;
  /** Beyond this distance (m) the sound is not captioned. */
  range: number;
  /** Seconds on screen. */
  ttl: number;
}

export const CAPTIONS: Readonly<Record<CaptionId, CaptionDef>> = {
  horn: { bn: 'হর্ন', en: 'Horn', priority: 2, cooldown: 2.5, range: 45, ttl: 1.8 },
  thunder: { bn: 'বজ্রপাত', en: 'Thunder', priority: 2, cooldown: 6, range: 5000, ttl: 2.6 },
  siren: { bn: 'সাইরেন', en: 'Siren', priority: 3, cooldown: 8, range: 140, ttl: 2.6 },
  'steps-behind': {
    bn: 'পেছনে পায়ের শব্দ',
    en: 'Footsteps behind you',
    priority: 3,
    cooldown: 5,
    range: 9,
    ttl: 2.2,
  },
  'tram-bell': {
    bn: 'ট্রামের ঘণ্টা',
    en: 'Tram bell',
    priority: 2,
    cooldown: 3,
    range: 60,
    ttl: 2,
  },
  'temple-bell': {
    bn: 'মন্দিরের ঘণ্টা',
    en: 'Temple bell',
    priority: 1,
    cooldown: 4,
    range: 80,
    ttl: 2,
  },
  conch: { bn: 'শঙ্খধ্বনি', en: 'Conch shell', priority: 1, cooldown: 6, range: 120, ttl: 2.4 },
  ulu: { bn: 'উলুধ্বনি', en: 'Ulu dhwani', priority: 1, cooldown: 6, range: 120, ttl: 2.4 },
  crash: { bn: 'ধাক্কা', en: 'Crash', priority: 3, cooldown: 1.2, range: 80, ttl: 1.6 },
  screech: {
    bn: 'টায়ারের আওয়াজ',
    en: 'Tyres screech',
    priority: 2,
    cooldown: 3,
    range: 60,
    ttl: 1.6,
  },
  splash: { bn: 'জলের ছপছপ', en: 'Splashing', priority: 1, cooldown: 5, range: 20, ttl: 1.4 },
};

export interface ActiveCaption {
  id: CaptionId;
  bn: string;
  en: string;
  priority: number;
  until: number;
}

export const MAX_VISIBLE = 3;

export class CaptionQueue {
  enabled = false;
  private readonly list: ActiveCaption[] = [];
  private readonly lastShown = new Map<CaptionId, number>();
  /** Bumped when the visible set changes, so the UI re-renders only then. */
  version = 0;

  /** A sound played `distance` metres from the listener at time `now`. True if it was captioned. */
  offer(id: CaptionId, distance: number, now: number): boolean {
    if (!this.enabled) return false;
    const def = CAPTIONS[id];
    if (!(distance <= def.range)) return false;
    this.prune(now);
    const last = this.lastShown.get(id);
    if (last !== undefined && now - last < def.cooldown) return false;
    const existing = this.list.findIndex((c) => c.id === id);
    if (existing >= 0) this.list.splice(existing, 1);
    if (this.list.length >= MAX_VISIBLE) {
      // Drop the lowest-priority (oldest among equals); refuse if everything outranks us.
      let worst = 0;
      for (let i = 1; i < this.list.length; i++)
        if (this.list[i]!.priority < this.list[worst]!.priority) worst = i;
      if (this.list[worst]!.priority > def.priority) return false;
      this.list.splice(worst, 1);
    }
    this.lastShown.set(id, now);
    this.list.push({ id, bn: def.bn, en: def.en, priority: def.priority, until: now + def.ttl });
    this.version++;
    return true;
  }

  /** Visible captions at `now`, oldest first. */
  active(now: number): readonly ActiveCaption[] {
    this.prune(now);
    return this.list;
  }

  setEnabled(on: boolean): void {
    if (this.enabled === on) return;
    this.enabled = on;
    if (!on) this.clear();
  }

  clear(): void {
    if (this.list.length) this.version++;
    this.list.length = 0;
    this.lastShown.clear();
  }

  private prune(now: number): void {
    let w = 0;
    for (let i = 0; i < this.list.length; i++)
      if (this.list[i]!.until > now) this.list[w++] = this.list[i]!;
    if (w !== this.list.length) {
      this.list.length = w;
      this.version++;
    }
  }
}

/** Display text: both languages, e.g. "[হর্ন · Horn]". */
export function captionText(c: Pick<ActiveCaption, 'bn' | 'en'>): string {
  return `[${c.bn} · ${c.en}]`;
}
