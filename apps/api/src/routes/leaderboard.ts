import type { FastifyPluginAsync } from 'fastify';
import type { Db } from '../db.js';

const MISSION_PATTERN = '^[a-z0-9_-]{1,48}$';

const postBody = {
  type: 'object',
  required: ['player', 'mission', 'score'],
  properties: {
    // Trimmed in the handler; the schema only bounds the raw input.
    player: { type: 'string', minLength: 1, maxLength: 100 },
    mission: { type: 'string', pattern: MISSION_PATTERN },
    score: { type: 'integer', minimum: 0, maximum: 10_000_000 },
  },
} as const;

const getQuery = {
  type: 'object',
  properties: {
    mission: { type: 'string', pattern: MISSION_PATTERN },
    limit: { type: 'integer', default: 10 },
  },
} as const;

interface ScoreRow {
  player: string;
  mission: string;
  score: number;
  created_at: string | Date;
}

/** POST /leaderboard submits a score; GET /leaderboard lists the top scores. */
export const leaderboardRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.post<{ Body: { player: string; mission: string; score: number } }>(
    '/leaderboard',
    { schema: { body: postBody } },
    async (req, reply) => {
      const player = req.body.player.trim();
      if (player.length < 1 || player.length > 24) {
        return reply.code(400).send({ error: 'player must be 1-24 characters' });
      }
      try {
        const { rows } = await db.query(
          'INSERT INTO leaderboard (player, mission, score) VALUES ($1, $2, $3) RETURNING id',
          [player, req.body.mission, req.body.score],
        );
        const id = (rows[0] as { id: string | number }).id;
        return reply.code(201).send({ id: Number(id) });
      } catch (err) {
        req.log.warn({ err }, 'leaderboard: insert failed');
        return reply.code(503).send({ error: 'database unavailable' });
      }
    },
  );

  app.get<{ Querystring: { mission?: string; limit: number } }>(
    '/leaderboard',
    { schema: { querystring: getQuery } },
    async (req, reply) => {
      const limit = Math.min(50, Math.max(1, req.query.limit));
      try {
        const { rows } = await db.query(
          `SELECT player, mission, score, created_at FROM leaderboard
           WHERE ($1::text IS NULL OR mission = $1)
           ORDER BY score DESC, created_at ASC LIMIT $2`,
          [req.query.mission ?? null, limit],
        );
        return (rows as ScoreRow[]).map((r) => ({
          player: r.player,
          mission: r.mission,
          score: r.score,
          createdAt: r.created_at,
        }));
      } catch (err) {
        req.log.warn({ err }, 'leaderboard: query failed');
        return reply.code(503).send({ error: 'database unavailable' });
      }
    },
  );
};
