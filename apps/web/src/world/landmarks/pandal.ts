import * as THREE from 'three';
import { SITES } from '../constants';
import { mulberry32 } from '../random';
import { Builder, std } from './builder';
import type { GlowSet } from './glow';

/**
 * Durga Puja pandal district: a tiered temple-style pandal with a stylised ten-armed idol,
 * two themed side pandals, a maroon carpet plaza and strings of twinkling lights.
 * Everything is original, stylised geometry.
 */
export function buildPandals(glow: GlowSet): { builder: Builder; bulbs: THREE.InstancedMesh } {
  const b = new Builder('puja-district');
  const { x, z } = SITES.pandal;
  const red = std(0x9b1c1c, 0.8);
  const white = std(0xf6efe0, 0.8);
  const goldMat = glow.make(0xffc94a, 0.9, 1.5);
  const bamboo = std(0xb78a4a, 0.9);

  b.box(std(0x6a1d2a, 1), 82, 0.06, 70, x, 0.05, z); // carpeted plaza

  // Main pandal: stacked shrinking tiers under a pointed roof.
  const mz = z + 18;
  b.box(red, 26, 8, 16, x, 4, mz, true);
  b.box(white, 22, 5, 13, x, 10.5, mz);
  b.box(red, 17, 4, 10, x, 15, mz);
  b.cone(goldMat, 8.5, 9, x, 21.5, mz, 4).rotation.y = Math.PI / 4;
  b.sphere(goldMat, 0.9, x, 26.7, mz);
  for (let i = -4; i <= 4; i++) b.cyl(bamboo, 0.25, 0.25, 8, x + i * 3, 4, mz + 8.4, 6); // front frame
  b.box(std(0x1a0b0b, 1), 14, 6, 0.3, x, 4, mz + 8.2); // shrine opening

  // The idol: pedestal, body, ten arms, halo and a lion.
  const skin = std(0xd9843c, 0.7);
  const sari = std(0xc4162a, 0.7);
  b.box(goldMat, 6, 1, 4, x, 1.2, mz + 7);
  b.cyl(sari, 0.9, 1.5, 3.6, x, 3.4, mz + 7, 10);
  b.sphere(skin, 0.7, x, 5.7, mz + 7);
  b.cyl(goldMat, 1.5, 1.5, 0.12, x, 5.9, mz + 6.7, 20).rotation.x = Math.PI / 2; // halo
  for (let i = 0; i < 10; i++) {
    const a = (i / 9 - 0.5) * Math.PI * 1.1;
    const arm = b.box(
      skin,
      0.16,
      2.3,
      0.16,
      x + Math.sin(a) * 1.5,
      4.5 + Math.cos(a) * 0.9,
      mz + 7,
    );
    arm.rotation.z = -a;
  }
  b.box(std(0xd4a017, 0.8), 2.4, 1.1, 1.2, x - 3.2, 1.9, mz + 7.5); // lion body
  b.sphere(std(0xd4a017, 0.8), 0.6, x - 4.2, 2.4, mz + 7.5);

  // Side pandals with colourful striped tiers (a lantern-themed one and a pagoda).
  const stripe = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xfb8c00];
  for (const [sx, sz] of [
    [x - 30, z - 12],
    [x + 30, z - 12],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      b.box(std(stripe[i]!, 0.8), 9 - i * 1.4, 2.2, 9 - i * 1.4, sx, 1.1 + i * 2.2, sz, i === 0);
    }
    b.cone(goldMat, 2.5, 3.5, sx, 13.3, sz, 4);
  }

  // String lights: bulbs hung along catenaries between poles around the plaza.
  const rng = mulberry32(7);
  const palette = [0xffd27a, 0xff9a4a, 0xffe9a8, 0xff6fb1, 0x7ad7ff].map((c) => new THREE.Color(c));
  const poles: [number, number][] = [
    [x - 38, z - 32],
    [x + 38, z - 32],
    [x + 38, z + 32],
    [x - 38, z + 32],
    [x, z - 32],
    [x, z + 32],
  ];
  const strands: [[number, number], [number, number]][] = [
    [poles[0]!, poles[4]!],
    [poles[4]!, poles[1]!],
    [poles[1]!, poles[2]!],
    [poles[2]!, poles[5]!],
    [poles[5]!, poles[3]!],
    [poles[3]!, poles[0]!],
    [poles[4]!, poles[5]!],
    [
      [x - 38, z],
      [x + 38, z],
    ],
  ];
  for (const [px, pz] of poles) b.cyl(bamboo, 0.18, 0.22, 11, px, 5.5, pz, 6);
  const bulbGeo = new THREE.SphereGeometry(0.22, 6, 5);
  const bulbMat = glow.make(0xffffff, 0.35, 2.2);
  const per = 34;
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, strands.length * per);
  const m = new THREE.Matrix4();
  let n = 0;
  for (const [[ax, az], [bx, bz]] of strands) {
    for (let i = 0; i < per; i++) {
      const t = i / (per - 1);
      const sag = Math.sin(t * Math.PI) * 2.2;
      m.makeTranslation(ax + (bx - ax) * t, 10.5 - sag, az + (bz - az) * t);
      bulbs.setMatrixAt(n, m);
      bulbs.setColorAt(n, palette[Math.floor(rng() * palette.length)]!);
      n++;
    }
  }
  b.group.add(bulbs);
  return { builder: b, bulbs };
}
