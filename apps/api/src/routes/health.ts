import type { FastifyPluginAsync } from 'fastify';
import type { Db } from '../db.js';

/**
 * GET /health -> 200 when the API and DB are both up, 503 (with the same JSON shape)
 * when the DB is unreachable. The game client treats a 503 as "API up, saves unavailable".
 */
export const healthRoutes: FastifyPluginAsync<{ db: Db }> = async (app, { db }) => {
  app.get('/health', async (_req, reply) => {
    const uptime = process.uptime();
    try {
      await db.query('SELECT 1');
      return { status: 'ok', uptime, db: { connected: true } };
    } catch (err) {
      app.log.warn({ err }, 'health: database check failed');
      return reply.code(503).send({
        status: 'degraded',
        uptime,
        db: {
          connected: false,
          error: err instanceof Error ? err.message : 'unknown',
        },
      });
    }
  });
};
