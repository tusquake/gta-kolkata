import { getMissionName } from '../i18n/missionNames';
import type { MissionDef, MissionStatus, Step } from '../missions/runner';
import { CHAPTERS, STORY_TITLE } from './chapters';
import { NIGHT_ARC_ID, NIGHT_CHAPTERS, NIGHT_TITLE } from './nightCity';

/**
 * Mission Log: pure grouping and status logic (no DOM). The panel in ui/missionLogPanel.ts draws
 * the model; the game feeds it the MissionRunner's state.
 */
export type LogStatus = 'locked' | 'available' | 'active' | 'done';

export interface LogEntry {
  id: string;
  title: string;
  titleBn: string;
  titleRomanised: string;
  blurb: string;
  reward: number;
  status: LogStatus;
  /** True when the last attempt failed (the mission is available again). */
  failed: boolean;
  /** Why it is locked (English), or null. */
  lockReason: string | null;
  /** Protagonist tag for Raater Shohor missions. */
  protagonist: string | null;
  start: { x: number; z: number };
}

export interface LogGroup {
  id: string;
  kind: 'arc' | 'side';
  titleBn: string;
  titleEn: string;
  /** Arc label such as "Arc 2 · Raater Shohor". */
  subtitle: string;
  entries: LogEntry[];
  done: number;
  total: number;
}

export interface MissionLogModel {
  groups: LogGroup[];
  done: number;
  total: number;
  /** Whole-number completion percentage, 0..100. */
  percent: number;
}

/** The slice of MissionRunner the log reads (keeps this module testable without the runner). */
export interface LogSource {
  status(id: string): MissionStatus;
}

const SIDE_LABELS: Record<string, [bengali: string, english: string]> = {
  classic: ['পুরনো কাজ', 'Classic jobs'],
  taxi: ['ট্যাক্সি', 'Taxi'],
  delivery: ['ডেলিভারি', 'Deliveries'],
  photo: ['ছবি', 'Photography'],
  minigame: ['খেলা', 'Games and contests'],
  transit: ['যাতায়াত', 'Getting around'],
  food: ['খাবার', 'Food'],
  books: ['বই', 'Books'],
  race: ['দৌড়', 'Races'],
  festival: ['উৎসব', 'Festivals'],
  tram: ['ট্রাম', 'Tram'],
  metro: ['মেট্রো', 'Metro'],
  ferry: ['খেয়া', 'Ferry'],
  bookhunt: ['বইপাড়া', 'Book hunt'],
  pandal: ['প্যান্ডেল', 'Pandals'],
  hidden: ['গোপন', 'Hidden finds'],
};

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Which log group a mission belongs to. */
export function groupKeyOf(def: MissionDef): { id: string; kind: 'arc' | 'side' } {
  if (def.arc) return { id: `arc:${def.arc}:${def.arcChapter ?? ''}`, kind: 'arc' };
  if (def.chapter) {
    const i = CHAPTERS.findIndex((c) => c.id === def.chapter);
    return { id: `arc:ghore-pherar:${Math.floor(Math.max(0, i) / 4)}`, kind: 'arc' };
  }
  return { id: `side:${def.category ?? 'classic'}`, kind: 'side' };
}

const nameOf = (def: MissionDef): { en: string; bn: string; rom: string } => {
  const n = getMissionName(def.id);
  return {
    en: n?.english ?? def.title,
    bn: n?.bengali ?? def.titleBn ?? '',
    rom: n?.romanised ?? '',
  };
};

/** First unmet prerequisite's name, as a sentence; null when everything required is done. */
export function lockReason(
  def: MissionDef,
  defs: readonly MissionDef[],
  source: LogSource,
): string | null {
  for (const r of def.requires ?? []) {
    if (source.status(r) === 'completed') continue;
    const req = defs.find((d) => d.id === r);
    const label = req ? nameOf(req).en : r;
    const where = req?.arc
      ? ' (Raater Shohor)'
      : req?.chapter
        ? ` (Ghore Pherar Golpo ${CHAPTERS.findIndex((c) => c.id === req.chapter) + 1}/16)`
        : '';
    return `Complete "${label}"${where} first`;
  }
  return null;
}

export function statusOf(source: LogSource, id: string): LogStatus {
  const s = source.status(id);
  return s === 'completed'
    ? 'done'
    : s === 'active'
      ? 'active'
      : s === 'locked'
        ? 'locked'
        : 'available';
}

export function buildEntry(
  def: MissionDef,
  defs: readonly MissionDef[],
  source: LogSource,
): LogEntry {
  const n = nameOf(def);
  const status = statusOf(source, def.id);
  return {
    id: def.id,
    title: n.en,
    titleBn: n.bn,
    titleRomanised: n.rom,
    blurb: def.blurb,
    reward: def.reward,
    status,
    failed: source.status(def.id) === 'failed',
    lockReason: status === 'locked' ? lockReason(def, defs, source) : null,
    protagonist: def.protagonist ?? null,
    start: def.start,
  };
}

function describeGroup(
  id: string,
  kind: 'arc' | 'side',
  first: MissionDef,
): Omit<LogGroup, 'entries' | 'done' | 'total'> {
  if (kind === 'side') {
    const key = id.slice(5);
    const [bn, en] = SIDE_LABELS[key] ?? [titleCase(key), titleCase(key)];
    return { id, kind, titleBn: bn, titleEn: en, subtitle: 'Side missions' };
  }
  if (first.arc === NIGHT_ARC_ID) {
    const ch = NIGHT_CHAPTERS.find((c) => c.id === first.arcChapter);
    const n = NIGHT_CHAPTERS.findIndex((c) => c.id === first.arcChapter) + 1;
    return {
      id,
      kind,
      titleBn: ch?.bengali ?? NIGHT_TITLE.bengali,
      titleEn: ch?.english ?? NIGHT_TITLE.english,
      subtitle: `Arc 2 · ${NIGHT_TITLE.romanised} · chapter ${n}/${NIGHT_CHAPTERS.length}`,
    };
  }
  const part = Number(id.split(':')[2] ?? 0);
  const from = CHAPTERS[part * 4];
  const to = CHAPTERS[Math.min(CHAPTERS.length - 1, part * 4 + 3)];
  return {
    id,
    kind,
    titleBn: `${from?.bengali ?? ''} – ${to?.bengali ?? ''}`,
    titleEn: `${from?.english ?? ''} to ${to?.english ?? ''}`,
    subtitle: `Arc 1 · ${STORY_TITLE.romanised} · chapters ${part * 4 + 1}-${part * 4 + 4}`,
  };
}

/** Builds the whole log: arcs first (Arc 1, then Arc 2), then side missions by category. */
export function buildMissionLog(defs: readonly MissionDef[], source: LogSource): MissionLogModel {
  const order: string[] = [];
  const buckets = new Map<string, { kind: 'arc' | 'side'; defs: MissionDef[] }>();
  for (const def of defs) {
    const { id, kind } = groupKeyOf(def);
    let b = buckets.get(id);
    if (!b) {
      b = { kind, defs: [] };
      buckets.set(id, b);
      order.push(id);
    }
    b.defs.push(def);
  }
  const rank = (id: string): number =>
    id.startsWith('arc:ghore-pherar') ? 0 : id.startsWith('arc:') ? 1 : 2;
  order.sort((a, b) => rank(a) - rank(b)); // stable: keeps catalog order within a rank
  const groups: LogGroup[] = order.map((id) => {
    const b = buckets.get(id)!;
    const entries = b.defs.map((d) => buildEntry(d, defs, source));
    return {
      ...describeGroup(id, b.kind, b.defs[0]!),
      entries,
      done: entries.filter((e) => e.status === 'done').length,
      total: entries.length,
    };
  });
  const done = groups.reduce((n, g) => n + g.done, 0);
  const total = groups.reduce((n, g) => n + g.total, 0);
  return { groups, done, total, percent: total ? Math.floor((done / total) * 100) : 0 };
}

export const STATUS_LABEL: Record<LogStatus, string> = {
  locked: 'Locked',
  available: 'Available',
  active: 'In progress',
  done: 'Done ✓',
};

/**
 * Where the guide arrow / minimap flag should point for a tracked mission: the current objective
 * while it is running (goto/dwell target, or the nearest uncollected point), else its start.
 */
export function trackedWaypoint(
  def: MissionDef,
  active: { def: MissionDef | null; step: Step | null; remaining: { x: number; z: number }[] },
  from: { x: number; z: number },
): { x: number; z: number } {
  if (active.def?.id === def.id && active.step) {
    const s = active.step;
    if ((s.kind === 'goto' || s.kind === 'dwell') && s.target)
      return { x: s.target.x, z: s.target.z };
    if (s.kind === 'collect' && active.remaining.length) {
      let best = active.remaining[0]!;
      let bd = Infinity;
      for (const p of active.remaining) {
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      return { x: best.x, z: best.z };
    }
  }
  return { x: def.start.x, z: def.start.z };
}
