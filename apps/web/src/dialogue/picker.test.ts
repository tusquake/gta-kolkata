import { describe, expect, it } from 'vitest';
import { DialogueSystem } from './picker';
import { LANDMARKS } from '../world/landmarkIds';
import { loadDialogues, type DialogueLine } from './types';

const mk = (id: string, context: string, category = 'greeting', speaker?: string): DialogueLine =>
  ({
    speaker,
    reviewed: false,
    id,
    category,
    bengaliScript: 'ক',
    romanised: id,
    englishMeaning: id,
    context,
  }) as DialogueLine;

function setup(lines: DialogueLine[], rngValue = 0) {
  let t = 100000;
  const sys = new DialogueSystem(lines, { now: () => t, rng: () => rngValue });
  return { sys, advance: (ms: number) => (t += ms) };
}

describe('DialogueSystem', () => {
  it('returns null for unknown context', () => {
    const { sys } = setup([mk('a', 'x')]);
    expect(sys.pick('nope')).toBeNull();
  });

  it('is deterministic with a fixed rng', () => {
    const lines = [mk('a', 'x'), mk('b', 'x'), mk('c', 'x')];
    expect(setup(lines, 0).sys.pick('x')?.id).toBe('a');
    expect(setup(lines, 0.99).sys.pick('x')?.id).toBe('c');
  });

  it('applies the global gap', () => {
    const { sys, advance } = setup([mk('a', 'x', 'c1'), mk('b', 'y', 'c2')]);
    expect(sys.pick('x')).not.toBeNull();
    advance(1000);
    expect(sys.pick('y')).toBeNull();
    advance(900);
    expect(sys.pick('y')?.id).toBe('b');
  });

  it('applies the per-category cooldown', () => {
    const { sys, advance } = setup([mk('a', 'x'), mk('b', 'y')]);
    expect(sys.pick('x')).not.toBeNull();
    advance(3000);
    expect(sys.pick('y')).toBeNull();
    advance(3100);
    expect(sys.pick('y')?.id).toBe('b');
  });

  it('applies the per-line cooldown', () => {
    const { sys, advance } = setup([mk('a', 'x')]);
    expect(sys.pick('x')?.id).toBe('a');
    advance(20000);
    expect(sys.pick('x')).toBeNull();
    advance(25001);
    expect(sys.pick('x')?.id).toBe('a');
  });

  it('prefers least recently used lines', () => {
    const { sys, advance } = setup([mk('a', 'x'), mk('b', 'x')]);
    expect(sys.pick('x')?.id).toBe('a');
    advance(7000);
    // 'a' is on cooldown, so 'b'; later both are ready and 'a' is older.
    expect(sys.pick('x')?.id).toBe('b');
    advance(46000);
    expect(sys.pick('x')?.id).toBe('a');
  });

  it('filters by category and reset clears cooldowns', () => {
    const { sys } = setup([mk('a', 'x', 'c1'), mk('b', 'x', 'c2')]);
    expect(sys.pick('x', 'c2')?.id).toBe('b');
    expect(sys.pick('x')).toBeNull();
    sys.reset();
    expect(sys.pick('x', 'c2')?.id).toBe('b');
  });
});

describe('speaker filter and pickFor', () => {
  it('filters by speaker', () => {
    const { sys } = setup([mk('a', 'x', 'c1', 'thakuma'), mk('b', 'x', 'c2', 'pishi')]);
    expect(sys.pick('x', undefined, 'pishi')?.id).toBe('b');
    expect(sys.pick('x', undefined, 'nobody')).toBeNull();
  });

  it('pickFor matches a context prefix', () => {
    const { sys } = setup([mk('a', 'visit-one', 'landmark'), mk('b', 'other')]);
    expect(sys.pickFor('visit-')?.id).toBe('a');
    expect(sys.pickFor('zzz-')).toBeNull();
  });
});

describe('dialogues.json data', () => {
  const lines = loadDialogues();
  const blocklist = ['idiot', 'stupid', 'shut up', 'damn', 'hell', 'bastard', 'fool'];

  it('has at least 200 lines with unique ids', () => {
    expect(lines.length).toBeGreaterThanOrEqual(200);
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
  });

  it('has all fields non-empty', () => {
    for (const l of lines) {
      for (const k of [
        'id',
        'category',
        'bengaliScript',
        'romanised',
        'englishMeaning',
        'context',
      ]) {
        expect(String((l as unknown as Record<string, unknown>)[k] ?? '').trim()).not.toBe('');
      }
    }
  });

  it('has a boolean reviewed flag on every line', () => {
    for (const l of lines) expect(typeof l.reviewed).toBe('boolean');
  });

  it('keeps every context the game already uses', () => {
    const ctx = new Set<string>(lines.map((l) => l.context));
    for (const c of [
      'player-near-npc',
      'player-leaves-npc',
      'taxi-hail',
      'taxi-fare-offer',
      'ride-start',
      'ride-end',
      'ride-fast',
      'chaos-high',
      'traffic-jam',
      'horn-honked',
      'near-miss',
      'near-chai-stall',
      'near-sweet-shop',
      'near-phuchka-stall',
      'near-shop',
      'mission-start',
      'mission-complete',
      'mission-fail',
      'mission-hint',
      'durga-puja',
      'poila-boishakh',
      'kali-puja',
      'police-chase',
      'rain-start',
      'rain-heavy',
      'pedestrian-idle',
    ])
      expect(ctx.has(c)).toBe(true);
  });

  it('has a visit line for at least 30 known landmarks', () => {
    const ids = new Set(LANDMARKS.map((l) => l.id));
    const visits = lines.filter((l) => l.context.startsWith('visit-'));
    expect(visits.length).toBeGreaterThanOrEqual(30);
    for (const v of visits) expect(ids.has(v.context.slice('visit-'.length))).toBe(true);
  });

  it('tags family and character lines with a speaker', () => {
    for (const l of lines.filter((x) => x.context.startsWith('chat-')))
      expect(l.speaker).toBeTruthy();
  });

  it('has Bengali-block characters in every bengaliScript', () => {
    for (const l of lines) expect(l.bengaliScript).toMatch(/[ঀ-৿]/);
  });

  it('uses ASCII-only romanisation', () => {
    for (const l of lines) expect(l.romanised).toMatch(/^[\x20-\x7e]+$/);
  });

  it('contains no blocklisted words', () => {
    for (const l of lines) {
      const text = `${l.romanised} ${l.englishMeaning}`.toLowerCase();
      for (const w of blocklist) expect(text).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });
});
