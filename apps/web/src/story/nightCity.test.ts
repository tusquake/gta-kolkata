import { describe, expect, it } from 'vitest';
import dialogues from '../dialogue/dialogues.json';
import { getMissionName } from '../i18n/missionNames';
import { ALL_MISSIONS } from '../missions/catalog';
import { isKnownEvent } from '../missions/events';
import { MissionRunner, type MissionDef } from '../missions/runner';
import { siteById } from '../world/landmarkSites';
import {
  NIGHT_CHAPTERS,
  NIGHT_FINALE_ID,
  NIGHT_GATE_MISSION,
  NIGHT_LANDMARK_IDS,
  NIGHT_MISSIONS,
  NIGHT_NPCS,
  currentNightChapter,
} from './nightCity';
import { PROTAGONISTS } from './protagonists';
import { SPEAKERS_WITH_CHAT, StoryNpcs, STORY_NPCS, npcById } from './storyNpcs';

const play = (r: MissionRunner, def: MissionDef): void => {
  expect(r.start(def.id), def.id).toBe(true);
  for (let guard = 0; r.active && guard < 500; guard++) {
    const step = r.step!;
    const t = step.target;
    const base = {
      dt: 0.5,
      player: { x: t?.x ?? 0, z: t?.z ?? 0, vehicle: step.vehicle ?? null },
      chaseDistance: step.kind === 'chase' ? 1 : null,
    };
    for (const p of step.kind === 'collect' ? (step.points ?? []) : [])
      r.update({ ...base, player: { ...base.player, x: p.x, z: p.z } });
    if (step.kind === 'event') for (let i = 0; i < (step.count ?? 1); i++) r.fire(step.event!);
    r.update(base);
  }
};

describe('Raater Shohor catalog', () => {
  it('has 12-16 missions in 4 chapters, alternating two protagonists', () => {
    expect(NIGHT_MISSIONS.length).toBeGreaterThanOrEqual(12);
    expect(NIGHT_MISSIONS.length).toBeLessThanOrEqual(16);
    expect(NIGHT_CHAPTERS).toHaveLength(4);
    const ids = new Set(PROTAGONISTS.map((p) => p.id as string));
    for (const m of NIGHT_MISSIONS) expect(ids.has(m.protagonist!), m.id).toBe(true);
    for (const c of NIGHT_CHAPTERS)
      expect(
        NIGHT_MISSIONS.some((m) => m.arcChapter === c.id),
        c.id,
      ).toBe(true);
    expect(new Set(NIGHT_MISSIONS.map((m) => m.protagonist)).size).toBe(2);
  });

  it('is unique, chained from the arc-1 gate and acyclic', () => {
    const all = new Set(ALL_MISSIONS.map((m) => m.id));
    expect(all.size).toBe(ALL_MISSIONS.length);
    expect(all.has(NIGHT_GATE_MISSION)).toBe(true);
    NIGHT_MISSIONS.forEach((m, i) => {
      expect(m.requires).toEqual([i === 0 ? NIGHT_GATE_MISSION : NIGHT_MISSIONS[i - 1]!.id]);
      expect(m.chapter, 'arc 2 must not borrow arc-1 chapter ids').toBeUndefined();
    });
    expect(NIGHT_FINALE_ID).toBe(NIGHT_MISSIONS.at(-1)!.id);
  });

  it('has bilingual names, valid events and landmarks', () => {
    for (const id of NIGHT_LANDMARK_IDS) expect(siteById(id), id).toBeDefined();
    for (const m of NIGHT_MISSIONS) {
      const n = getMissionName(m.id);
      expect(n?.bengali, m.id).toMatch(/[ঀ-৿]/);
      expect(n?.romanised).toMatch(/^[\x20-\x7e]+$/);
      for (const s of m.steps) if (s.event) expect(isKnownEvent(s.event), s.event).toBe(true);
      expect(Math.abs(m.start.x) < 430 && Math.abs(m.start.z) < 430).toBe(true);
    }
  });

  it('rewards scale up and only talks to characters present in that chapter', () => {
    const rewards = NIGHT_MISSIONS.map((m) => m.reward);
    expect(rewards).toEqual([...rewards].sort((a, b) => a - b));
    for (const m of NIGHT_MISSIONS)
      for (const s of m.steps)
        if (s.event?.startsWith('talk:')) {
          const npc = NIGHT_NPCS.find((n) => n.id === s.event!.slice(5));
          expect(npc, s.event).toBeDefined();
          expect(npc!.chapters, `${m.id} ${npc!.id}`).toContain(m.arcChapter);
        }
  });

  it('plays through in order once arc 1 chapter 2 is done', () => {
    const r = new MissionRunner(ALL_MISSIONS);
    expect(r.status(NIGHT_MISSIONS[0]!.id)).toBe('locked');
    for (const id of ['story-arrival', NIGHT_GATE_MISSION])
      play(r, ALL_MISSIONS.find((m) => m.id === id)!);
    for (const m of NIGHT_MISSIONS) {
      expect(r.status(m.id)).toBe('available');
      play(r, m);
      expect(r.status(m.id)).toBe('completed');
    }
  });

  it('shows the right characters per night chapter', () => {
    const status = (done: number) => (id: string) => {
      const i = NIGHT_MISSIONS.findIndex((m) => m.id === id);
      return i < done ? 'completed' : i === done ? 'available' : 'locked';
    };
    expect(currentNightChapter(() => 'locked')).toBeNull();
    expect(currentNightChapter(status(0))).toBe('raat-nameh');
    expect(currentNightChapter(status(NIGHT_MISSIONS.length))).toBe('all');
    const npcs = new StoryNpcs();
    expect(npcs.isShown('montu')).toBe(false);
    npcs.setNightChapter('tikit-chakkar');
    expect(npcs.isShown('montu')).toBe(true);
    expect(npcs.isShown('lahiri-babu')).toBe(false);
    npcs.setChapter('idol'); // arc 1 refresh must not hide or show arc-2 characters
    expect(npcs.isShown('montu')).toBe(true);
    npcs.setNightChapter(null);
    expect(npcs.isShown('montu')).toBe(false);
    expect(npcs.talkLines('montu')).toEqual([]);
    npcs.setNightChapter('all');
    expect(npcs.talkLines('montu')).toEqual(['chat-montu']);
  });
});

describe('Raater Shohor cast and dialogue', () => {
  it('has 5+ new characters with chat lines in dialogues.json', () => {
    expect(NIGHT_NPCS.length).toBeGreaterThanOrEqual(5);
    const lines = dialogues as {
      id: string;
      context: string;
      speaker?: string;
      reviewed: boolean;
      bengaliScript: string;
      romanised: string;
      englishMeaning: string;
    }[];
    for (const n of NIGHT_NPCS) {
      expect(npcById(n.id)).toBeDefined();
      expect(SPEAKERS_WITH_CHAT).toContain(n.speaker);
      expect(n.bengali).toMatch(/[ঀ-৿]/);
      const mine = lines.filter((l) => l.context === `chat-${n.speaker}`);
      expect(mine.length, n.id).toBeGreaterThanOrEqual(3);
      for (const l of mine) {
        expect(l.reviewed).toBe(false);
        expect(l.speaker).toBe(n.speaker);
        expect(l.bengaliScript).toMatch(/[ঀ-৿]/);
        expect(l.romanised.trim()).not.toBe('');
        expect(l.englishMeaning.trim()).not.toBe('');
      }
    }
    expect(STORY_NPCS.length).toBeGreaterThanOrEqual(13);
    const ids = lines.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
