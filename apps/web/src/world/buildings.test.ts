import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createBuildings } from './buildings';
import { MeshBuilder } from './meshBuilder';

const mat = new THREE.MeshBasicMaterial();

describe('createBuildings', () => {
  it('has no buildings in the river column', () => {
    expect(createBuildings(0, 0, [], mat, mat)).toBeNull();
  });

  it('builds merged meshes with one collider and one info entry per building', () => {
    const b = createBuildings(-2, 2, [], mat, mat)!;
    expect(b.mesh.children.length).toBeGreaterThanOrEqual(2);
    expect(b.boxes.length).toBeGreaterThan(20);
    expect(b.buildings).toHaveLength(b.boxes.length);
    const geo = (b.mesh.children[0] as THREE.Mesh).geometry;
    for (const attr of ['position', 'normal', 'uv', 'color'])
      expect(geo.getAttribute(attr)).toBeDefined();
    expect(b.geometries.length).toBe(b.mesh.children.length);
  });

  it('uses at least 10 distinct archetypes over a few chunks', () => {
    const ids = new Set<string>();
    for (const [cx, cz] of [
      [2, 1],
      [3, -2],
      [-2, 2],
      [1, -3],
      [4, 3],
      [-3, -1],
      [2, 4],
      [-1, -4],
    ])
      for (const b of createBuildings(cx!, cz!, [], mat, mat)?.buildings ?? []) ids.add(b.id);
    expect(ids.size).toBeGreaterThanOrEqual(10);
  });

  it('gives the lite variant identical colliders', () => {
    const full = createBuildings(-2, 2, [], mat, mat, { detail: 'full' })!;
    const lite = createBuildings(-2, 2, [], mat, mat, { detail: 'lite' })!;
    expect(lite.boxes).toEqual(full.boxes);
    const verts = (b: typeof full) =>
      b.geometries.reduce((n, g) => n + g.getAttribute('position').count, 0);
    expect(verts(lite)).toBeLessThan(verts(full));
  });

  it('is deterministic for a chunk', () => {
    const a = createBuildings(3, -2, [], mat, mat)!;
    const b = createBuildings(3, -2, [], mat, mat)!;
    expect(b.boxes).toEqual(a.boxes);
  });

  it('keeps buildings off a road running through the chunk', () => {
    const open = createBuildings(-2, 2, [], mat, mat)!;
    // A wide road straight through the middle of chunk (-2, 2): x -160, z 120..200.
    const road = [{ ax: -160, az: 120, bx: -160, bz: 200, half: 7, road: 0 }];
    const blocked = createBuildings(-2, 2, road, mat, mat)!;
    expect(blocked.boxes.length).toBeLessThan(open.boxes.length);
    expect(blocked.boxes.every((bx) => Math.abs(bx.x + 160) > 7 + 3)).toBe(true);
  });

  it('gives every building a plausible height for its archetype', () => {
    const b = createBuildings(-2, 2, [], mat, mat)!;
    b.buildings.forEach((info, i) => {
      const h = b.boxes[i]!.hy * 2;
      expect(h).toBeCloseTo(info.h, 5);
      if (info.id === 'shrine') expect(h).toBeLessThan(6);
      else expect(h).toBeGreaterThanOrEqual(6.5);
      expect(h).toBeLessThanOrEqual(3.8 + 8 * 3.4 + 0.01);
    });
  });
});

describe('MeshBuilder', () => {
  it('turns a box into 5 quads (no bottom) with matching attribute counts', () => {
    const m = new MeshBuilder();
    m.solid([0, 0, 0], [1, 1, 1], new THREE.Color(1, 1, 1));
    const g = m.build()!;
    expect(g.getAttribute('position').count).toBe(20);
    expect(g.getAttribute('uv').count).toBe(20);
    expect(g.index!.count).toBe(30);
  });

  it('returns null when empty', () => {
    expect(new MeshBuilder().build()).toBeNull();
  });
});
