import type { Db } from '../db.js';

/** In-memory Db for route tests: understands just the statements the routes issue. */
export function createFakeDb(opts: { fail?: boolean } = {}): Db {
  const saves = new Map<string, { data: unknown; updated_at: string }>();
  const scores: {
    id: number;
    player: string;
    mission: string;
    score: number;
    created_at: string;
  }[] = [];
  return {
    async query(sql, params = []) {
      if (opts.fail) throw new Error('ECONNREFUSED');
      const now = new Date().toISOString();
      if (sql.includes('INSERT INTO saves')) {
        const [slot, json] = params as [string, string];
        saves.set(slot, { data: JSON.parse(json), updated_at: now });
        return { rows: [{ slot, updated_at: now }] };
      }
      if (sql.includes('FROM saves')) {
        const slot = params[0] as string;
        const s = saves.get(slot);
        return { rows: s ? [{ slot, ...s }] : [] };
      }
      if (sql.includes('INSERT INTO leaderboard')) {
        const [player, mission, score] = params as [string, string, number];
        const id = scores.length + 1;
        scores.push({ id, player, mission, score, created_at: now });
        return { rows: [{ id: String(id) }] };
      }
      if (sql.includes('FROM leaderboard')) {
        const [mission, limit] = params as [string | null, number];
        const rows = scores
          .filter((r) => mission === null || r.mission === mission)
          .sort((a, b) => b.score - a.score)
          .slice(0, limit);
        return { rows };
      }
      return { rows: [] };
    },
    async end() {},
  };
}
