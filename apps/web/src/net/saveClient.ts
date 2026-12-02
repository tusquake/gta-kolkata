export interface SaveData {
  version: 1;
  savedAt: number;
  player: { x: number; y: number; z: number };
  mode: 'onFoot' | 'driving';
  money: number;
  chaos: number;
  hour: number;
  missions: { current: string | null; completed: string[]; collected: string[] };
}

export interface ScoreEntry {
  player: string;
  mission: string;
  score: number;
  createdAt: string;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrArr = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 1000 && v.every((s) => typeof s === 'string' && s.length <= 64);

/** Strictly validates untrusted save data; returns a clean copy or null. */
export function validateSave(raw: unknown): SaveData | null {
  if (!isObj(raw) || raw.version !== 1 || !isNum(raw.savedAt)) return null;
  const { player, missions } = raw;
  if (!isObj(player) || !isNum(player.x) || !isNum(player.y) || !isNum(player.z)) return null;
  if (raw.mode !== 'onFoot' && raw.mode !== 'driving') return null;
  if (!isNum(raw.money) || raw.money < 0) return null;
  if (!isNum(raw.chaos) || raw.chaos < 0) return null;
  if (!isNum(raw.hour) || raw.hour < 0 || raw.hour >= 24) return null;
  if (!isObj(missions)) return null;
  const { current, completed, collected } = missions;
  if (current !== null && (typeof current !== 'string' || current.length > 64)) return null;
  if (!isStrArr(completed) || !isStrArr(collected)) return null;
  return {
    version: 1,
    savedAt: raw.savedAt,
    player: { x: player.x, y: player.y, z: player.z },
    mode: raw.mode,
    money: raw.money,
    chaos: raw.chaos,
    hour: raw.hour,
    missions: { current, completed: [...completed], collected: [...collected] },
  };
}

export interface SaveClientOptions {
  fetchImpl?: typeof fetch;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
}

const TIMEOUT_MS = 4000;

function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Saves to localStorage always and to the API when reachable. Never throws. */
export class SaveClient {
  private readonly fetchImpl: typeof fetch;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | undefined;

  constructor(opts: SaveClientOptions = {}) {
    this.fetchImpl = opts.fetchImpl ?? ((...a) => fetch(...a));
    this.storage = opts.storage ?? defaultStorage();
  }

  private key(slot: string): string {
    return `gta-kolkata:${slot}`;
  }

  async save(data: SaveData, slot = 'slot1'): Promise<{ local: boolean; remote: boolean }> {
    let local = false;
    try {
      this.storage?.setItem(this.key(slot), JSON.stringify(data));
      local = this.storage !== undefined;
    } catch {
      local = false;
    }
    let remote = false;
    try {
      const res = await this.fetchImpl(`/api/saves/${encodeURIComponent(slot)}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ data }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      remote = res.ok;
    } catch {
      remote = false;
    }
    return { local, remote };
  }

  async load(slot = 'slot1'): Promise<{ data: SaveData | null; source: 'api' | 'local' | 'none' }> {
    try {
      const res = await this.fetchImpl(`/api/saves/${encodeURIComponent(slot)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const body = (await res.json()) as unknown;
        const data = validateSave(isObj(body) ? body.data : null);
        if (data) return { data, source: 'api' };
      }
    } catch {
      // fall through to localStorage
    }
    try {
      const text = this.storage?.getItem(this.key(slot));
      if (text) {
        const data = validateSave(JSON.parse(text));
        if (data) return { data, source: 'local' };
      }
    } catch {
      // corrupt JSON or storage blocked
    }
    return { data: null, source: 'none' };
  }

  async submitScore(player: string, mission: string, score: number): Promise<boolean> {
    try {
      const res = await this.fetchImpl('/api/leaderboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ player, mission, score }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return res.status === 201;
    } catch {
      return false;
    }
  }

  async topScores(mission: string, limit = 10): Promise<ScoreEntry[]> {
    try {
      const qs = new URLSearchParams({ mission, limit: String(limit) });
      const res = await this.fetchImpl(`/api/leaderboard?${qs}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return [];
      const body = (await res.json()) as unknown;
      if (!Array.isArray(body)) return [];
      return body.filter(
        (r): r is ScoreEntry =>
          isObj(r) &&
          typeof r.player === 'string' &&
          typeof r.mission === 'string' &&
          isNum(r.score) &&
          typeof r.createdAt === 'string',
      );
    } catch {
      return [];
    }
  }
}
