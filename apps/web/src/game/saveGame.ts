import type { SaveData } from '../net/saveClient';
import type { MissionSave } from '../missions/runner';

export interface SaveSnapshot {
  player: { x: number; y: number; z: number };
  mode: 'onFoot' | 'driving';
  money: number;
  chaos: number;
  hour: number;
  missions: MissionSave;
}

/** Builds the persisted save record from live game state. */
export function toSaveData(s: SaveSnapshot, now = Date.now()): SaveData {
  return {
    version: 1,
    savedAt: now,
    player: { ...s.player },
    mode: s.mode,
    money: Math.max(0, Math.round(s.money)),
    chaos: Math.max(0, Math.min(100, s.chaos)),
    hour: ((s.hour % 24) + 24) % 24,
    missions: {
      current: s.missions.current,
      completed: [...s.missions.completed],
      collected: [...s.missions.collected],
    },
  };
}

/** Keeps a loaded position safe: finite and inside the map (otherwise the default start). */
export function safePosition(
  p: { x: number; y: number; z: number },
  fallback: { x: number; y: number; z: number },
): { x: number; y: number; z: number } {
  const ok =
    [p.x, p.y, p.z].every(Number.isFinite) &&
    Math.abs(p.x) < 430 &&
    Math.abs(p.z) < 430 &&
    p.y > -3 &&
    p.y < 60;
  return ok ? { x: p.x, y: Math.max(p.y, 0.9), z: p.z } : fallback;
}
