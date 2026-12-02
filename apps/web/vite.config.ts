import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { buildAutoManifest } from './src/audio/autoManifest';

// Inside Docker the repo's /assets folder is mounted at /assets; locally it is ../../assets.
const assetsDir = process.env.ASSETS_DIR ?? '../../assets';
const usePolling = process.env.CHOKIDAR_USEPOLLING === 'true';

/** Serves/writes /audio/music/manifest.json for dropped-in songs when no manifest.json exists. */
function autoMusicManifest(): Plugin {
  const dir = join(assetsDir, 'audio', 'music');
  const URL_PATH = '/audio/music/manifest.json';
  const doc = (): string | null => {
    if (!existsSync(dir) || existsSync(join(dir, 'manifest.json'))) return null;
    const m = buildAutoManifest(readdirSync(dir));
    return m.tracks.length ? JSON.stringify(m) : null;
  };
  return {
    name: 'auto-music-manifest',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== URL_PATH) return next();
        const body = doc();
        if (!body) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    closeBundle() {
      const body = doc();
      if (!body) return;
      const out = join('dist', 'audio', 'music');
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, 'manifest.json'), body);
    },
  };
}

export default defineConfig({
  plugins: [autoMusicManifest()],
  publicDir: assetsDir,
  server: {
    host: '0.0.0.0', // listen on all interfaces so the published container port works
    port: 5173,
    strictPort: true,
    // HMR websocket goes through the same published port on the host.
    hmr: { clientPort: Number(process.env.WEB_PORT ?? 5173) },
    watch: usePolling ? { usePolling: true, interval: 300 } : undefined,
    proxy: {
      // Browser calls /api/health -> API receives /health (no CORS needed in dev).
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  preview: { host: '0.0.0.0', port: 4173 },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Heavy libraries get their own chunks so they cache independently of game code.
        manualChunks: (id) =>
          id.includes('rapier3d')
            ? 'rapier'
            : id.includes('node_modules/three')
              ? 'three'
              : undefined,
      },
    },
    chunkSizeWarningLimit: 2300, // rapier3d-compat embeds its WASM (~2 MB, 760 KB gzipped)
  },
});
