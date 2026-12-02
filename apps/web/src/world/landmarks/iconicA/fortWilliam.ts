import * as THREE from 'three';
import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { std } from '../builder';
import { Local } from './common';

/** Fort William (exterior): octagonal curtain wall, eight star bastions, a moat, a gatehouse and a bridge. */
export function buildFortWilliam(glow: GlowSet, site: LandmarkSite): Builder {
  const L = new Local(site, glow);
  const { m } = L;
  const wall = std(0x8e5a47, 0.95);
  const wallTop = std(0x7a4a3a, 0.95);
  const stone = std(0xb9b0a0, 0.9);
  const yellow = std(0xd8c68a, 0.85);
  const saffron = std(0xe8832a, 0.8);
  const green = std(0x1f8a4c, 0.8);

  // Moat (shallow water slab) around a raised octagonal island.
  L.ground(m.water, 80, 70, 0, 0, 0.12);
  const island = L.col(m.lawn, 34, 34, 0.3, 0, 0, 0, 8);
  island.rotation.y = Math.PI / 8;
  island.scale.y = 1;
  const R = 29; // vertex radius of the octagon wall (apothem ~26.8)
  const ap = R * Math.cos(Math.PI / 8);
  const verts: [number, number][] = [];
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    verts.push([R * Math.sin(a), R * Math.cos(a)]);
  }
  // Curtain wall: wall body, parapet and merlons for one straight run.
  const curtain = (x1: number, z1: number, x2: number, z2: number) => {
    L.wallBetween(wall, x1, z1, x2, z2, 7, 3, 0, true);
    L.wallBetween(wallTop, x1, z1, x2, z2, 0.6, 3.8, 7, false);
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 3));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const mer = L.blk(wallTop, 1.2, 1, 1.2, x1 + (x2 - x1) * t, 7.6, z1 + (z2 - z1) * t);
      mer.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    }
  };
  // The front edge (vertices 7 -> 0) is split by an 9 m gate opening.
  for (let k = 0; k < 7; k++)
    curtain(verts[k]![0], verts[k]![1], verts[k + 1]![0], verts[k + 1]![1]);
  curtain(verts[7]![0], ap, -4.5, ap);
  curtain(4.5, ap, verts[0]![0], ap);
  L.blk(wallTop, 8, 1.2, 3.8, 0, 7, ap); // lintel/arch crown over the gate
  // Gatehouse towers and lamps.
  for (const s of [-1, 1]) {
    L.blk(wall, 4, 10, 4.4, s * 6.2, 0, ap, false);
    L.blk(wallTop, 4.6, 0.7, 5, s * 6.2, 10, ap);
    L.chhatri(stone, yellow, s * 6.2, 10.7, ap, 1);
    L.lampPost(s * 6, ap + 6, 3.4);
  }
  // Star bastions: triangular prisms pointing outward from each vertex.
  verts.forEach(([vx, vz], k) => {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    const cx = vx + Math.sin(a) * 1.6;
    const cz = vz + Math.cos(a) * 1.6;
    const b = L.col(wall, 5.2, 5.2, 7.5, cx, 0, cz, 3);
    b.rotation.y = a;
    const cap = L.col(wallTop, 5.4, 5.4, 0.6, cx, 7.5, cz, 3);
    cap.rotation.y = a;
    L.b.boxes.push({ x: site.x + cx, y: 3.75, z: site.z + cz, hx: 2.6, hy: 3.75, hz: 2.6 });
  });
  // Stone bridge over the moat from the gate (non-blocking path).
  L.blk(stone, 7, 0.5, 11, 0, 0, ap + 6.5);
  for (const s of [-1, 1]) L.blk(stone, 0.5, 1.2, 11, s * 3.5, 0, ap + 6.5);
  // Interior: parade ground, barracks along the inside, central block, flagpole.
  L.ground(m.sand, 36, 36, 0, 0, 0.35);
  L.blk(yellow, 24, 5.5, 7, 0, 0.3, -12, true);
  L.gable(m.red, 8, 2.2, 25, 0, 5.8, -12).rotation.y = Math.PI / 2;
  for (let i = 0; i < 6; i++) L.arch(m.win, 1.3, 3, -9 + i * 3.6, 0.9, -8.35);
  for (const s of [-1, 1]) {
    L.blk(yellow, 5.5, 4.6, 20, s * 17.5, 0.3, 0, true);
    L.blk(m.red, 6, 0.5, 20.6, s * 17.5, 4.9, 0);
    for (let i = 0; i < 4; i++) L.arch(m.win, 1.2, 2.6, s * 14.7, 0.9, -7.5 + i * 5, 'x');
  }
  L.col(m.dark, 0.12, 0.18, 16, 0, 0.3, 4, 8);
  const flag = (mat: THREE.Material, y: number) => L.blk(mat, 3.4, 0.55, 0.06, 1.8, y, 4);
  flag(saffron, 15.2);
  flag(m.white, 14.65);
  flag(green, 14.1);
  L.ball(m.gold, 0.25, 0, 16.5, 4);
  for (const s of [-1, 1]) {
    L.palm(s * 12, 8, 1);
    L.tree(s * 28, 36.3, 1.1, s > 0);
  }
  // Name board on a stand to the side of the bridge approach.
  for (const sx of [-1, 1]) L.blk(m.dark, 0.3, 3, 0.3, sx * 5.2 + 12, 0, 36.2);
  L.board('ফোর্ট উইলিয়াম', 'Fort William', 10.4, 2.4, 12, 4.2, 36.3, { bg: '#e8dcc0' });
  return L.b;
}
