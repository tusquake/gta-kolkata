import { describe, expect, it } from 'vitest';
import dialogues from '../dialogue/dialogues.json';
import { getMissionName } from '../i18n/missionNames';
import { talkEvent } from '../missions/events';
import { CHAPTERS, NPC_IDS, chapterLetter, chapterOfMission, nextChapter } from './chapters';
import { STORY_CHAPTER_IDS, LETTERS } from './lettersData';
import { STORY_MISSIONS, storyMission } from './story';
import { STORY_NPCS, StoryNpcs, SPEAKERS_WITH_CHAT, npcById } from './storyNpcs';

describe('story missions', () => {
  it('has one mission per chapter, in order, chained with requires', () => {
    expect(STORY_MISSIONS.map((m) => m.chapter)).toEqual([...STORY_CHAPTER_IDS]);
    STORY_MISSIONS.forEach((m, i) => {
      expect(m.category).toBe('story');
      expect(m.requires).toEqual(i === 0 ? undefined : [STORY_MISSIONS[i - 1]!.id]);
      expect(chapterOfMission(m.id)).toBe(m.chapter);
      expect(getMissionName(m.id)?.bengali).toMatch(/[ঀ-৿]/);
    });
    expect(CHAPTERS).toHaveLength(16);
    expect(storyMission('idol')?.failEvents).toEqual(['fragile:broken']);
    expect(nextChapter('arrival')?.id).toBe('mishti');
    expect(nextChapter('homecoming')).toBeNull();
  });

  it('has a Thakuma letter for every chapter', () => {
    for (const id of STORY_CHAPTER_IDS) expect(chapterLetter(id)?.chapterId).toBe(id);
    expect(chapterLetter('nope')).toBeNull();
    expect(LETTERS.length).toBe(STORY_CHAPTER_IDS.length);
  });

  it('only talks to known characters', () => {
    for (const m of STORY_MISSIONS)
      for (const s of m.steps)
        if (s.event?.startsWith('talk:')) expect(npcById(s.event.slice(5))).toBeDefined();
    expect(talkEvent('thakuma')).toBe('talk:thakuma');
  });
});

describe('story npcs', () => {
  it('has valid data for every character', () => {
    expect(STORY_NPCS.map((n) => n.id).sort()).toEqual([...NPC_IDS].sort());
    for (const n of STORY_NPCS) {
      expect(n.bengali).toMatch(/[ঀ-৿]/);
      expect(n.english.trim()).not.toBe('');
      expect(n.role.trim()).not.toBe('');
      expect(Number.isFinite(n.home.x) && Math.abs(n.home.x) < 430).toBe(true);
      expect(Number.isFinite(n.home.z) && Math.abs(n.home.z) < 430).toBe(true);
    }
  });

  it('uses speaker ids and contexts that exist in dialogues.json', () => {
    const contexts = new Set((dialogues as { context: string }[]).map((d) => d.context));
    for (const s of SPEAKERS_WITH_CHAT) expect(contexts.has(`chat-${s}`), s).toBe(true);
    expect(contexts.has('player-near-npc')).toBe(true);
  });

  it('builds figures, finds the nearest and respects chapter visibility', () => {
    const npcs = new StoryNpcs();
    expect(npcs.group.children).toHaveLength(STORY_NPCS.length);
    const thakuma = npcById('thakuma')!;
    expect(npcs.nearest({ x: thakuma.home.x + 1, z: thakuma.home.z }, 5)?.id).toBe('thakuma');
    expect(npcs.nearest({ x: 0, z: -400 }, 2)).toBeNull();
    npcs.setChapter('idol');
    expect(npcs.isShown('idol-maker')).toBe(true);
    expect(npcs.isShown('tram-conductor')).toBe(false);
    const kumartuli = npcById('idol-maker')!.home;
    expect(npcs.nearest(kumartuli, 3)?.id).toBe('idol-maker');
    npcs.visible = false;
    expect(npcs.nearest(kumartuli, 3)).toBeNull();
    npcs.visible = true;
    expect(npcs.talkLines('thakuma')).toEqual(['chat-thakuma']);
    expect(npcs.talkLines('tram-conductor')).toContain('player-near-npc');
    expect(npcs.talkLines('tram-conductor', 'idol')).toEqual([]);
    expect(() => npcs.update(0.016)).not.toThrow();
  });
});

describe('story characters approach the player', () => {
  it('walk over, stop at conversation distance, greet once, then return home', () => {
    const npcs = new StoryNpcs();
    const n = npcs.shownNpcs()[0]!;
    const player = { x: n.home.x + 20, z: n.home.z };
    let greets = 0;
    for (let i = 0; i < 900; i++) npcs.update(1 / 30, player, () => void greets++);
    const at = npcs.positionOf(n.id)!;
    expect(Math.hypot(at.x - player.x, at.z - player.z)).toBeLessThan(2.6);
    expect(greets).toBe(1);
    for (let i = 0; i < 3000; i++) npcs.update(1 / 30, { x: n.home.x + 500, z: n.home.z });
    const back = npcs.positionOf(n.id)!;
    expect(Math.hypot(back.x - n.home.x, back.z - n.home.z)).toBeLessThan(1);
  });
  it('retries the greeting while the dialogue system is cooling down', () => {
    const npcs = new StoryNpcs();
    const n = npcs.shownNpcs()[0]!;
    const player = { x: n.home.x + 5, z: n.home.z };
    let calls = 0;
    for (let i = 0; i < 400; i++) npcs.update(1 / 30, player, () => ++calls >= 3);
    expect(calls).toBe(3);
  });
});
