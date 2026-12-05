import { describe, expect, it } from 'vitest';
import type { SkyState } from '../timeOfDay';
import { computeSkyState } from '../timeOfDay';
import {
  LightningScheduler,
  SPEED_OF_SOUND,
  applyLightning,
  flashShape,
  thunderGain,
} from './lightning';

function seeded(seed = 7): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

function run(
  s: LightningScheduler,
  seconds: number,
  ctx: Parameters<LightningScheduler['update']>[1],
) {
  const thunders: number[] = [];
  let peak = 0;
  for (let t = 0; t < seconds; t += 0.05) {
    s.update(0.05, ctx);
    peak = Math.max(peak, s.flash);
    if (s.takeThunder()) thunders.push(t);
  }
  return { thunders, peak };
}

describe('lightning', () => {
  it('never strikes in dry weather or drizzle', () => {
    const s = new LightningScheduler(seeded());
    run(s, 600, { rain: 0.35 });
    expect(s.strikes).toBe(0);
    expect(s.flash).toBe(0);
  });

  it('strikes repeatedly in a monsoon storm', () => {
    const s = new LightningScheduler(seeded());
    run(s, 300, { rain: 1 });
    expect(s.strikes).toBeGreaterThan(4);
  });

  it('flash is a short double pulse that ends', () => {
    expect(flashShape(0)).toBeGreaterThan(0.5);
    expect(flashShape(0.12)).toBeLessThan(0.4);
    expect(flashShape(0.2)).toBeGreaterThan(0.8);
    expect(flashShape(0.6)).toBe(0);
    expect(flashShape(-1)).toBe(0);
  });

  it('thunder is delayed by the distance over the speed of sound', () => {
    const s = new LightningScheduler(seeded(3));
    s.strike();
    expect(s.inFlight).toBe(1);
    let elapsed = 0;
    let got = null as ReturnType<LightningScheduler['takeThunder']>;
    while (!got && elapsed < 30) {
      s.update(0.05, { rain: 1 });
      elapsed += 0.05;
      got = s.takeThunder();
    }
    expect(got).not.toBeNull();
    expect(Math.abs(elapsed - got!.distance / SPEED_OF_SOUND)).toBeLessThan(0.15);
    expect(elapsed).toBeGreaterThan(0.5);
  });

  it('far thunder is quieter than near thunder', () => {
    expect(thunderGain(300, false, false)).toBeGreaterThan(thunderGain(4000, false, false));
  });

  it('calm mode is softer and rarer', () => {
    const a = new LightningScheduler(seeded(11));
    const b = new LightningScheduler(seeded(11));
    const normal = run(a, 600, { rain: 1 });
    const calm = run(b, 600, { rain: 1, calm: true });
    expect(b.strikes).toBeLessThan(a.strikes);
    expect(calm.peak).toBeLessThan(normal.peak);
    expect(thunderGain(1000, true, false)).toBeLessThan(thunderGain(1000, false, false));
  });

  it('sacred places never get louder thunder than half', () => {
    for (const d of [100, 300, 1000, 3000]) {
      expect(thunderGain(d, false, true)).toBeLessThanOrEqual(0.5);
      expect(thunderGain(d, false, true)).toBeLessThanOrEqual(thunderGain(d, false, false));
    }
  });

  it('applyLightning brightens, and is the identity at zero', () => {
    const base: SkyState = computeSkyState(21);
    expect(applyLightning(base, 0)).toBe(base);
    const lit = applyLightning(base, 1);
    expect(lit.hemiIntensity).toBeGreaterThan(base.hemiIntensity);
    expect(lit.fogColor[2]).toBeGreaterThan(base.fogColor[2]);
  });
});
