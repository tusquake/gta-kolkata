import { describe, expect, it } from 'vitest';
import { getMissionName } from '../i18n/missionNames';
import { FOODS } from '../culture/food/foods';
import { METRO_STATIONS } from '../metro/metroData';
import { STORY_CHAPTER_IDS } from '../story/lettersData';
import { HIDDEN_MISSIONS } from '../story/hiddenMissions';
import { NIGHT_MISSIONS } from '../story/nightCity';
import { ALL_MISSIONS, EXTRA_MISSIONS, FOOD_TRAIL_IDS } from './catalog';
import { MISSIONS } from './defs';
import {
  FERRY_PLACES,
  FRAGILE_BROKEN,
  MINIGAME_IDS,
  ateEvent,
  ferryArriveEvent,
  isKnownEvent,
  metroArriveEvent,
  minigameWinEvent,
  photoEvent,
  stampEvent,
  tramEvent,
} from './events';
import { MissionRunner, type MissionContext, type MissionDef } from './runner';

const inMap = (v: number) => Number.isFinite(v) && Math.abs(v) < 430;

/** Plays a mission to the end with simulated context and events. Returns the runner. */
function play(r: MissionRunner, def: MissionDef): void {
  expect(r.start(def.id)).toBe(true);
  let guard = 0;
  while (r.active && guard++ < 500) {
    const step = r.step!;
    const base: MissionContext = {
      dt: 0.5,
      player: { x: 0, z: 0, vehicle: step.vehicle ?? null },
      chaseDistance: step.kind === 'chase' ? 1 : null,
    };
    if (step.target) base.player = { ...base.player, x: step.target.x, z: step.target.z };
    if (step.kind === 'collect') {
      for (const p of step.points ?? [])
        r.update({ ...base, player: { ...base.player, x: p.x, z: p.z } });
    }
    if (step.kind === 'event') for (let i = 0; i < (step.count ?? 1); i++) r.fire(step.event!);
    r.update(base);
  }
}

describe('mission catalog', () => {
  it('has the five originals plus at least 15 extras and the 16 story missions', () => {
    expect(MISSIONS).toHaveLength(5);
    expect(EXTRA_MISSIONS.length).toBeGreaterThanOrEqual(15);
    expect(ALL_MISSIONS).toHaveLength(
      5 + EXTRA_MISSIONS.length + 16 + NIGHT_MISSIONS.length + HIDDEN_MISSIONS.length,
    );
  });

  it('has unique ids and an acyclic requires graph', () => {
    const ids = ALL_MISSIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const byId = new Map(ALL_MISSIONS.map((m) => [m.id, m]));
    const state = new Map<string, 1 | 2>();
    const visit = (id: string) => {
      expect(byId.has(id), `requires target ${id} exists`).toBe(true);
      if (state.get(id) === 2) return;
      expect(state.get(id), `cycle at ${id}`).not.toBe(1);
      state.set(id, 1);
      for (const r of byId.get(id)!.requires ?? []) visit(r);
      state.set(id, 2);
    };
    ids.forEach(visit);
  });

  it('has valid steps, positions and Bengali names', () => {
    for (const m of ALL_MISSIONS) {
      expect(m.title.trim()).not.toBe('');
      expect(m.blurb.trim()).not.toBe('');
      expect(m.steps.length).toBeGreaterThan(0);
      expect(m.reward).toBeGreaterThan(0);
      expect(inMap(m.start.x) && inMap(m.start.z), `${m.id} start`).toBe(true);
      const stepIds = m.steps.map((s) => s.id);
      expect(new Set(stepIds).size, `${m.id} unique step ids`).toBe(stepIds.length);
      for (const s of m.steps) {
        expect(s.text.trim()).not.toBe('');
        if (s.kind === 'goto' || s.kind === 'dwell') {
          expect(s.target, `${m.id}/${s.id} target`).toBeDefined();
          expect(inMap(s.target!.x) && inMap(s.target!.z) && s.target!.r > 0).toBe(true);
        }
        if (s.kind === 'dwell' || s.kind === 'timer') expect(s.seconds).toBeGreaterThan(0);
        if (s.kind === 'collect') {
          expect(s.points?.length).toBeGreaterThan(0);
          for (const p of s.points!) expect(inMap(p.x) && inMap(p.z)).toBe(true);
        }
        if (s.kind === 'event') {
          expect(s.event, `${m.id}/${s.id} event`).toBeTruthy();
          expect(isKnownEvent(s.event!), `${s.event} in vocabulary`).toBe(true);
        }
      }
      for (const e of m.failEvents ?? []) expect(isKnownEvent(e)).toBe(true);
      if (m.timeLimit !== undefined) expect(m.timeLimit).toBeGreaterThan(0);
      const n = getMissionName(m.id);
      expect(n, `${m.id} name registered`).not.toBeNull();
      expect(n!.bengali).toMatch(/[ঀ-৿]/);
      expect(n!.romanised).toMatch(/^[\x20-\x7e]+$/);
      expect(n!.english.trim()).not.toBe('');
    }
  });

  it('keeps most extra missions unlocked from the start', () => {
    const open = EXTRA_MISSIONS.filter((m) => !m.requires?.length);
    expect(open.length).toBeGreaterThanOrEqual(EXTRA_MISSIONS.length - 3);
  });

  it('uses real food, station, mini-game and ferry ids', () => {
    const foods = new Set(FOODS.map((f) => f.id));
    expect(FOOD_TRAIL_IDS).toHaveLength(15);
    for (const id of FOOD_TRAIL_IDS) expect(foods.has(id), id).toBe(true);
    const stations = new Set(METRO_STATIONS.map((s) => s.id));
    const events = ALL_MISSIONS.flatMap((m) => m.steps.map((s) => s.event ?? ''));
    for (const e of events.filter((x) => x.startsWith('metro:arrive:')))
      expect(stations.has(e.split(':')[2]!), e).toBe(true);
    for (const e of events.filter((x) => x.startsWith('minigame:')))
      expect((MINIGAME_IDS as readonly string[]).includes(e.split(':')[1]!), e).toBe(true);
    for (const e of events.filter((x) => x.startsWith('ferry:')))
      expect((FERRY_PLACES as readonly string[]).includes(e.split(':')[2]!), e).toBe(true);
    for (const e of events.filter((x) => x.startsWith('ate:')))
      expect(foods.has(e.slice(4)), e).toBe(true);
  });

  it('builds event strings with the helpers', () => {
    expect(photoEvent('howrah-bridge')).toBe('photo:howrah-bridge');
    expect(ateEvent('rosogolla')).toBe('ate:rosogolla');
    expect(stampEvent(3)).toBe('stamp:pandal-3');
    expect(minigameWinEvent('carrom')).toBe('minigame:carrom:win');
    expect(metroArriveEvent('maidan')).toBe('metro:arrive:maidan');
    expect(ferryArriveEvent('howrah')).toBe('ferry:arrive:howrah');
    expect(tramEvent('ticket')).toBe('tram:ticket');
    expect(isKnownEvent('nonsense')).toBe(false);
    expect(isKnownEvent(FRAGILE_BROKEN)).toBe(true);
  });

  it('runs every mission through MissionRunner to completion', () => {
    const r = new MissionRunner(ALL_MISSIONS);
    // Story missions must be played in chain order; the rest are unlocked from the start.
    const order = [
      ...ALL_MISSIONS.filter((m) => !m.chapter && !m.arc && !m.requires?.length),
      ...ALL_MISSIONS.filter((m) => !m.chapter && !m.arc && m.requires?.length),
      ...ALL_MISSIONS.filter((m) => m.chapter),
      ...ALL_MISSIONS.filter((m) => m.arc),
    ];
    for (const m of order) {
      play(r, m);
      expect(r.status(m.id), m.id).toBe('completed');
    }
    expect(r.completed.size).toBe(ALL_MISSIONS.length);
  });

  it('fails the idol delivery when the cargo breaks', () => {
    const def = ALL_MISSIONS.find((m) => m.id === 'kumartuli-idol-delivery')!;
    const fails: string[] = [];
    const r = new MissionRunner(ALL_MISSIONS, { onFail: (_d, why) => fails.push(why) });
    r.start(def.id);
    r.update({
      dt: 0.1,
      player: { x: def.start.x, z: def.start.z, vehicle: null },
      chaseDistance: null,
    });
    expect(r.step?.id).toBe('pandal');
    r.fire(FRAGILE_BROKEN);
    expect(r.status(def.id)).toBe('failed');
    expect(fails[0]).toContain('fragile:broken');
    // And it can be retried successfully.
    play(r, def);
    expect(r.status(def.id)).toBe('completed');
  });

  it('completes event-driven missions only when events fire', () => {
    const r = new MissionRunner(ALL_MISSIONS);
    r.start('tram-conductor');
    const here = { dt: 0.1, player: { x: 0, z: 0, vehicle: null }, chaseDistance: null };
    const def = r.active!;
    r.update({
      ...here,
      player: { ...here.player, x: def.steps[0]!.target!.x, z: def.steps[0]!.target!.z },
    });
    r.fire('tram:board');
    for (let i = 0; i < 4; i++) r.fire('tram:ticket');
    r.update(here);
    expect(r.step?.id).toBe('tickets');
    r.fire('tram:ticket');
    r.update(here);
    expect(r.step?.id).toBe('alight');
    r.fire('tram:alight');
    r.update(here);
    expect(r.status('tram-conductor')).toBe('completed');
  });

  it('covers every story chapter exactly once', () => {
    const chapters = ALL_MISSIONS.filter((m) => m.chapter).map((m) => m.chapter);
    expect(chapters).toEqual([...STORY_CHAPTER_IDS]);
  });
});
