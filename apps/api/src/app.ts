import Fastify, { type FastifyInstance } from 'fastify';
import type { Db } from './db.js';
import { healthRoutes } from './routes/health.js';
import { leaderboardRoutes } from './routes/leaderboard.js';
import { savesRoutes } from './routes/saves.js';

/** Builds the Fastify app. Takes the db as a parameter so tests can inject a fake. */
export function buildApp(db: Db, opts: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: opts.logger ?? true });
  app.register(healthRoutes, { db });
  app.register(savesRoutes, { db });
  app.register(leaderboardRoutes, { db });
  return app;
}
