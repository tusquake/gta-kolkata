import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CharacterModel } from './characterModel';
import { groupWeights, kindWeights, pickLook, zoneKind, type LookKind } from './lookPicker';

const seeded = (seed: number) => {
  let a = seed;
  return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
};

const share = (hour: number, zone: string, weekday: boolean, pred: (k: LookKind) => boolean) => {
  const rng = seeded(11);
  let n = 0;
  const N = 3000;
  for (let i = 0; i < N; i++) if (pred(pickLook(rng, hour, zone, weekday).kind)) n++;
  return n / N;
};

describe('pickLook', () => {
  it('puts school uniforms on weekday mornings and afternoons only', () => {
    const isSchool = (k: LookKind) => k === 'school';
    expect(share(8.5, 'streets', true, isSchool)).toBeGreaterThan(0.05);
    expect(share(15.5, 'streets', true, isSchool)).toBeGreaterThan(0.05);
    expect(share(8.5, 'streets', false, isSchool)).toBe(0);
    expect(share(12, 'streets', true, isSchool)).toBe(0);
    expect(share(23, 'streets', true, isSchool)).toBe(0);
    const r = seeded(4);
    let kid = pickLook(r, 8.5, 'streets', true);
    for (let i = 0; i < 200 && kid.kind !== 'school'; i++) kid = pickLook(r, 8.5, 'streets', true);
    expect(kid.kind).toBe('school');
    expect(kid.look.style).toBe('uniform');
    expect(kid.look.height).toBeLessThan(0.9);
  });

  it('dresses commuters in office wear more at rush hour and at stations', () => {
    const office = (k: LookKind) => k === 'office-m' || k === 'office-f';
    const rush = share(9, 'streets', true, office);
    expect(rush).toBeGreaterThan(share(13, 'streets', true, office));
    expect(rush).toBeGreaterThan(share(22.5, 'streets', true, office));
    expect(share(9, 'sealdah-station', true, office)).toBeGreaterThan(rush);
  });

  it('makes elders with white hair, a stoop and a walking stick, more of them on morning walks', () => {
    const elder = (k: LookKind) => k === 'elder-m' || k === 'elder-f';
    expect(share(6, 'streets', true, elder)).toBeGreaterThan(share(13, 'streets', true, elder));
    expect(share(13, 'princep-ghat', true, elder)).toBeGreaterThan(
      share(13, 'streets', true, elder),
    );
    const rng = seeded(5);
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const p = pickLook(rng, 6.5, 'streets', true);
      if (!elder(p.kind)) continue;
      seen++;
      expect(p.look.stoop ?? 0).toBeGreaterThan(0.15);
      expect(p.look.height).toBeLessThan(1);
      expect([0xe8e8e8, 0xdcdcdc, 0xbdbdbd]).toContain(p.look.hairColor);
      if (p.kind === 'elder-m') expect(p.look.cane).toBe(true);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('covers the regional dress of the city', () => {
    const rng = seeded(21);
    const kinds = new Set<LookKind>();
    const hairs = new Set<string>();
    const styles = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      const p = pickLook(rng, 9, 'hogg-market', true);
      kinds.add(p.kind);
      hairs.add(p.look.hair);
      styles.add(p.look.style);
    }
    for (const k of [
      'saree',
      'salwar',
      'lungi',
      'dhuti',
      'sikh',
      'skullcap',
      'dhaka-topi',
    ] as LookKind[])
      expect(kinds.has(k), k).toBe(true);
    for (const h of ['turban', 'skullcap', 'dhaka', 'topi']) expect(hairs.has(h), h).toBe(true);
    for (const s of ['saree', 'kurta', 'lungi', 'dhuti', 'shirt', 'uniform'])
      expect(styles.has(s), s).toBe(true);
  });

  it('only offers gendered dress to the matching gender and keeps every look complete', () => {
    const f = kindWeights({ hour: 12 }, true);
    const m = kindWeights({ hour: 12 }, false);
    expect(f.saree).toBeGreaterThan(0);
    expect(m.saree).toBeUndefined();
    expect(m.lungi).toBeGreaterThan(0);
    expect(f.lungi).toBeUndefined();
    const rng = seeded(2);
    for (let i = 0; i < 500; i++) {
      const { look } = pickLook(rng, rng() * 24, 'streets', rng() < 0.7);
      for (const v of [
        look.top,
        look.bottom,
        look.skin,
        look.accent,
        look.hairColor,
        look.height,
        look.build,
      ])
        expect(Number.isFinite(v)).toBe(true);
      expect(look.height).toBeGreaterThan(0.6);
      expect(look.height).toBeLessThan(1.2);
    }
  });

  it('classifies zones and reports no school at night', () => {
    expect(zoneKind('howrah-station')).toBe('commute');
    expect(zoneKind('mullick-ghat')).toBe('leisure');
    expect(zoneKind('hogg-market')).toBe('market');
    expect(zoneKind('streets')).toBe('plain');
    expect(groupWeights({ hour: 2 }).school).toBe(0);
  });
});

describe('crowd models built from pickLook', () => {
  it('keeps meshes per figure flat (the new dress only swaps the head cap)', () => {
    const count = (o: THREE.Object3D) => {
      let n = 0;
      o.traverse((c) => c instanceof THREE.Mesh && n++);
      return n;
    };
    const rng = seeded(9);
    let max = 0;
    for (let i = 0; i < 150; i++) {
      const m = CharacterModel.random(rng, { hour: 6 + rng() * 14, zone: 'hogg-market' });
      m.setDetail(true);
      max = Math.max(max, count(m.root));
      m.animate(0.05, 1.2, false);
    }
    expect(max).toBeLessThan(75);
  });

  it('puts the stoop in the torso and a stick in elders hands once close up', () => {
    const r = seeded(8);
    let elder = CharacterModel.random(r, { hour: 6, zone: 'princep-ghat' });
    for (let i = 0; i < 300 && !elder.look.stoop; i++)
      elder = CharacterModel.random(r, { hour: 6, zone: 'princep-ghat' });
    expect(elder.look.stoop).toBeGreaterThan(0.15);
    const e = new CharacterModel(0xeeeeee, 0xb87c52, 0x222222, { cane: true, stoop: 0.3 });
    e.setDetail(true);
    expect(e.hasStick).toBe(true);
    e.animate(0.1, 0, false);
  });
});

describe('crowd bands', () => {
  it('splits the day and the week', async () => {
    const { crowdBand, isSchoolDay } = await import('./lookPicker');
    expect(crowdBand(8)).toBe(2);
    expect(crowdBand(8)).not.toBe(crowdBand(12));
    expect(crowdBand(15)).toBe(4);
    expect(crowdBand(23)).toBe(0);
    expect(crowdBand(-1)).toBe(0);
    expect(isSchoolDay(1)).toBe(true);
    expect([5, 6, 12, 13].every((d) => !isSchoolDay(d))).toBe(true);
  });
});
