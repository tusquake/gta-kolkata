import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool, initSchema, waitForDb } from './db.js';

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = buildApp(pool);

async function main(): Promise<void> {
  try {
    await waitForDb(pool);
    await initSchema(pool);
    app.log.info('database ready');
  } catch (err) {
    // Start anyway: /health reports degraded, the game falls back to localStorage saves.
    app.log.error({ err }, 'database unavailable at startup');
  }
  await app.listen({ port: config.port, host: config.host });
}

const shutdown = async () => {
  await app.close();
  await pool.end().catch(() => undefined);
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
