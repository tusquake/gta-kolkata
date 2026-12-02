import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CharacterModel } from './characterModel';

const seeded = (seed: number) => {
  let a = seed;
  return () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
};

const countMeshes = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((c) => c instanceof THREE.Mesh && n++);
  return n;
};

describe('CharacterModel', () => {
  it('produces a varied crowd (styles, hair, build, height)', () => {
    const rng = seeded(7);
    const people = Array.from({ length: 120 }, () => CharacterModel.random(rng));
    const styles = new Set(people.map((p) => p.look.style));
    const hairs = new Set(people.map((p) => p.look.hair));
    expect(styles.size).toBeGreaterThanOrEqual(5);
    expect(hairs.size).toBeGreaterThanOrEqual(4);
    expect(people.some((p) => p.look.female)).toBe(true);
    expect(people.some((p) => !p.look.female)).toBe(true);
    const heights = people.map((p) => p.look.height);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.08);
  });

  it('uses a cheap model far away and the articulated one up close', () => {
    const p = CharacterModel.random(seeded(3));
    const far = countMeshes(p.root);
    expect(p.isDetailed).toBe(false);
    p.setDetail(true);
    expect(p.isDetailed).toBe(true);
    const near = countMeshes(p.root);
    expect(near).toBeGreaterThan(far * 2);
    p.setDetail(false);
    expect(p.isDetailed).toBe(false);
  });

  it('animates both detail levels without producing NaNs, with bending knees and elbows', () => {
    const p = new CharacterModel(0xcc3333, 0xb87c52, 0x222222, { style: 'saree', female: true });
    p.animate(0.1, 2, false);
    p.setDetail(true);
    for (let i = 0; i < 120; i++) p.animate(1 / 30, i % 40 < 20 ? 0 : 3.5, i % 50 === 0);
    p.root.traverse((o) => {
      expect(Number.isFinite(o.rotation.x + o.rotation.y + o.rotation.z)).toBe(true);
      expect(Number.isFinite(o.position.x + o.position.y + o.position.z)).toBe(true);
    });
    // While walking, at least one knee is bent.
    let maxKnee = 0;
    const q = new CharacterModel();
    q.setDetail(true);
    for (let i = 0; i < 60; i++) {
      q.animate(1 / 30, 4, false);
      q.root.traverse((o) => (maxKnee = Math.max(maxKnee, o.rotation.x)));
    }
    expect(maxKnee).toBeGreaterThan(0.3);
  });

  it('recolours the main garment, tumbles, and reports a head position scaled by height', () => {
    const p = new CharacterModel(0x112233, 0xb87c52, 0x222222, { height: 0.8 });
    p.setDetail(true);
    p.recolor(0xff0000);
    let red = 0;
    p.root.traverse((o) => {
      if (
        o instanceof THREE.Mesh &&
        (o.material as THREE.MeshStandardMaterial).color.getHex() === 0xff0000
      )
        red++;
    });
    expect(red).toBeGreaterThan(0);
    p.setFall(1);
    p.root.position.set(1, 2, 3);
    const h = p.headPosition(new THREE.Vector3());
    expect(h.y).toBeCloseTo(2 + 1.95 * 0.8);
  });

  it('builds school children smaller than adults, and an umbrella on demand', () => {
    const c = CharacterModel.child(seeded(1));
    expect(c.look.height).toBeLessThan(0.85);
    c.setDetail(true);
    c.setUmbrella(true);
    let umbrellas = 0;
    c.root.traverse(
      (o) =>
        o.visible && o instanceof THREE.Mesh && o.geometry.type === 'ConeGeometry' && umbrellas++,
    );
    expect(umbrellas).toBeGreaterThan(0);
    c.setUmbrella(false);
  });
});
