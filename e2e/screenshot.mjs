// Boots the dev build in headless Chromium (software WebGL) and saves screenshots to /shots.
// Usage (inside Docker): `make shots` or `docker compose --profile e2e run --rm e2e`.
// Env: BASE_URL (default http://web:5173), ONLY (comma list of scenario names), SHOT_DIR.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://web:5173';
const DIR = process.env.SHOT_DIR ?? '/shots';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
mkdirSync(DIR, { recursive: true });

/** Scenes: each runs in the page with `g = window.__gtak` (dev build only). */
const SCENES = [
  { name: 'street-day', hour: 14.5, weather: 'clear', at: [63, 238], yaw: Math.PI, pitch: 0.14 },
  { name: 'street-golden', hour: 17.4, weather: 'clear', at: [63, 238], yaw: Math.PI, pitch: 0.12 },
  { name: 'street-night', hour: 21, weather: 'clear', at: [63, 238], yaw: Math.PI, pitch: 0.12 },
  { name: 'street-monsoon', hour: 16, weather: 'monsoon', at: [63, 238], yaw: Math.PI, pitch: 0.12 },
  { name: 'bridge-day', hour: 15, weather: 'clear', at: [150, 60], yaw: -1.0, pitch: 0.05 },
  { name: 'vehicle-lot', hour: 15, weather: 'clear', at: [57, 30], yaw: 0.2, pitch: 0.2 },
  { name: 'victoria', hour: 16.5, weather: 'clear', at: [212, 172], yaw: 0, pitch: 0.12 },
  { name: 'pandal-street', hour: 18.9, weather: 'clear', at: [263, 186], yaw: 0, pitch: 0.1 },
  { name: 'puja-night', hour: 20, weather: 'clear', at: [115, 215], yaw: 0, pitch: 0.12 },
];

const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));

console.log(`Opening ${BASE} ...`);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__gtak, null, { timeout: 240_000 });
await page.evaluate(() => window.__gtak.menu.hide());
await page.waitForTimeout(3000);

async function shot(name) {
  await page.screenshot({ path: `${DIR}/${name}.png` });
  console.log(`saved ${name}.png`);
}

for (const s of SCENES) {
  if (ONLY && !ONLY.has(s.name)) continue;
  await page.evaluate((s) => {
    const g = window.__gtak;
    g.world.weather.auto = false;
    g.world.weather.setMode(s.weather);
    g.world.weather.rain = s.weather === 'monsoon' ? 1 : 0;
    g.world.clock.set(s.hour);
    g.session.player.teleport({ x: s.at[0], y: 1.2, z: s.at[1] });
    g.session.camera.yaw = s.yaw;
    g.session.camera.pitch = s.pitch;
  }, s);
  await page.waitForTimeout(6000); // chunks stream in, physics settles
  await shot(s.name);
}

// Optional scenes that exist only once landmark/season work lands.
const extra = await page.evaluate(async () => {
  const out = [];
  for (const mod of ['iconicSitesA', 'iconicSitesB']) {
    try {
      const m = await import(/* @vite-ignore */ `/src/world/${mod}.ts`);
      const sites = Object.values(m).flat().filter((s) => s && s.id && s.photoSpot);
      out.push(...sites.map((s) => ({ id: s.id, ...s.photoSpot })));
    } catch {
      /* not there yet */
    }
  }
  return out;
});
for (const site of extra) {
  if (ONLY && !ONLY.has('landmarks') && !ONLY.has(site.id)) continue;
  await page.evaluate((s) => {
    const g = window.__gtak;
    g.world.clock.set(16.3);
    g.session.player.teleport({ x: s.x, y: 1.2, z: s.z });
    g.session.camera.yaw = s.yaw;
    g.session.camera.pitch = 0.12;
  }, site);
  await page.waitForTimeout(4500);
  await shot(`lm-${site.id}`);
}

// HUD expanded view.
if (!ONLY || ONLY.has('hud-expanded')) {
  await page.keyboard.down('Tab');
  await page.waitForTimeout(800);
  await shot('hud-expanded');
  await page.keyboard.up('Tab');
}

await browser.close();
if (problems.length) {
  console.log(`\n${problems.length} console problems (first 10):`);
  problems.slice(0, 10).forEach((p) => console.log(' -', p));
}
console.log('done');
