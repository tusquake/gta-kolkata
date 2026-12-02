import type { FastifyPluginAsync } from 'fastify';
import type { Db } from '../db.js';

const SLOT_PATTERN = '^[a-z0-9_-]{1,32}$';
const MAX_BODY_BYTES = 64 * 1024;

const params = {
  type: 'object',
  required: ['slot'],
  properties: { slot: { type: 'string', pattern: SLOT_PATTERN } },
} as const;

const putBody = {
  type: 'object',
  required: ['data'],
  properties: { data: { type: 'object' } },
} as const;

interface SaveRow {
  slot: string;
  data: unknown;
  updated_at: string | Date;
}

/** PUT/GET /saves/:slot — one JSON save document per slot. */
export const savesRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.put<{ Params: { slot: string }; Body: { data: object } }>(
    '/saves/:slot',
    { bodyLimit: MAX_BODY_BYTES, schema: { params, body: putBody } },
    async (req, reply) => {
      try {
        const { rows } = await db.query(
          `INSERT INTO saves (slot, data, updated_at) VALUES ($1, $2::jsonb, now())
           ON CONFLICT (slot) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
           RETURNING slot, updated_at`,
          [req.params.slot, JSON.stringify(req.body.data)],
        );
        const row = rows[0] as SaveRow;
        return { slot: row.slot, updatedAt: row.updated_at };
      } catch (err) {
        req.log.warn({ err }, 'saves: put failed');
        return reply.code(503).send({ error: 'database unavailable' });
      }
    },
  );

  app.get<{ Params: { slot: string } }>(
    '/saves/:slot',
    { schema: { params } },
    async (req, reply) => {
      try {
        const { rows } = await db.query(
          'SELECT slot, data, updated_at FROM saves WHERE slot = $1',
          [req.params.slot],
        );
        const row = rows[0] as SaveRow | undefined;
        if (!row) return reply.code(404).send({ error: 'save not found' });
        return { slot: row.slot, data: row.data, updatedAt: row.updated_at };
      } catch (err) {
        req.log.warn({ err }, 'saves: get failed');
        return reply.code(503).send({ error: 'database unavailable' });
      }
    },
  );
};
