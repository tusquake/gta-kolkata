import pg from 'pg';

/** The slice of pg.Pool the app needs; lets tests pass a tiny fake. */
export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  end(): Promise<void>;
}

export function createPool(databaseUrl: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 10,
    connectionTimeoutMillis: 3000,
  });
  // Idle clients emit 'error' when Postgres restarts; unhandled, that would crash the process.
  // The pool discards the dead client and reconnects on the next query.
  pool.on('error', (err) => console.warn('pg idle client error:', err.message));
  return pool;
}

/** Schema for save games + leaderboards (idempotent, used until real migrations are needed). */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS saves (
  slot        TEXT PRIMARY KEY,
  data        JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS leaderboard (
  id          BIGSERIAL PRIMARY KEY,
  player      TEXT NOT NULL,
  mission     TEXT NOT NULL,
  score       INTEGER NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leaderboard_mission_score ON leaderboard (mission, score DESC);
`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retries until Postgres accepts connections (compose healthcheck covers most, this covers the rest). */
export async function waitForDb(db: Db, attempts = 20, delayMs = 1000): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await db.query('SELECT 1');
      return;
    } catch (err) {
      if (i >= attempts) throw err;
      await sleep(delayMs);
    }
  }
}

export async function initSchema(db: Db): Promise<void> {
  await db.query(SCHEMA_SQL);
}
