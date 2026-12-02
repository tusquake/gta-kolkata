/** Environment-driven configuration. */
export interface Config {
  port: number;
  host: string;
  databaseUrl: string;
  isProd: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl: env.DATABASE_URL ?? 'postgres://gtak:gtak_dev_password@localhost:5432/gtak',
    isProd: env.NODE_ENV === 'production',
  };
}
