import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyStyle, clearStyle, defaultStyle } from './style';
import { createVehicleBody } from './vehicleModels';
import { ALL_SPECS, BICYCLE, TAXI } from './vehicleSpecs';

const wrap = (spec = TAXI) => {
  const root = new THREE.Group();
  root.add(createVehicleBody(spec));
  return root;
};
const deco = (r: THREE.Object3D) => r.getObjectByName('vehicle-style');
const count = (o: THREE.Object3D | undefined) => {
  let n = 0;
  o?.traverse(() => n++);
  return n;
};
const paintHexes = (root: THREE.Object3D) => {
  const out = new Set<number>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.userData?.['isPaint']) out.add(m.color.getHex());
  });
  return out;
};

describe('applyStyle', () => {
  it('repaints body-coloured materials and nothing else', () => {
    const root = wrap();
    applyStyle(root, TAXI, { color: 0x1f5fa8, garland: false, bell: false, art: 'none' });
    expect([...paintHexes(root)]).toEqual([0x1f5fa8]);
    // Repainting again uses the flag, not the old colour.
    applyStyle(root, TAXI, { color: 0xc62828, garland: false, bell: false });
    expect([...paintHexes(root)]).toEqual([0xc62828]);
    expect(deco(root)!.children).toHaveLength(0);
  });

  it('adds a garland and a bell on the front', () => {
    const root = wrap();
    applyStyle(root, TAXI, { ...defaultStyle(TAXI), garland: true, bell: true });
    const d = deco(root)!;
    expect(d.children.length).toBeGreaterThan(14);
    const box = new THREE.Box3().setFromObject(d);
    expect(box.min.z).toBeGreaterThan(1.5); // front of the car
    applyStyle(root, TAXI, defaultStyle(TAXI));
    expect(deco(root)!.children).toHaveLength(0);
    expect(root.children.filter((c) => c.name === 'vehicle-style')).toHaveLength(1);
  });

  it('paints bands, flowers and the lettered rear board', () => {
    const stripes = wrap();
    applyStyle(stripes, TAXI, { ...defaultStyle(TAXI), art: 'stripes' });
    expect(count(deco(stripes))).toBeGreaterThan(6);
    const flowers = wrap();
    applyStyle(flowers, TAXI, { ...defaultStyle(TAXI), art: 'flowers' });
    expect(count(deco(flowers))).toBeGreaterThan(30);
    for (const art of ['maa-er-doa', 'horn-ok-please'] as const) {
      const root = wrap(ALL_SPECS['truck']);
      applyStyle(root, ALL_SPECS['truck']!, { ...defaultStyle(ALL_SPECS['truck']!), art });
      const planes = deco(root)!.children.filter(
        (c) => (c as THREE.Mesh).geometry instanceof THREE.PlaneGeometry,
      );
      expect(planes).toHaveLength(1);
      const board = planes[0]!;
      expect(board.position.z).toBeLessThan(-3); // at the back
      expect(Math.cos(board.rotation.y)).toBeLessThan(0); // facing backwards
    }
  });

  it('suits slim vehicles (no side bands) and clears cleanly', () => {
    const root = wrap(BICYCLE);
    applyStyle(root, BICYCLE, { color: 0xff9800, garland: true, bell: true, art: 'stripes' });
    expect(deco(root)).toBeDefined();
    clearStyle(root);
    expect(deco(root)).toBeUndefined();
  });
});
