import * as THREE from 'three';
import { RIVER_HALF_WIDTH, WATER_LEVEL } from '../constants';
import { Builder, std } from './builder';
import type { GlowSet } from './glow';

interface Ferry {
  root: THREE.Group;
  lane: number;
  dir: 1 | -1;
  speed: number;
  offset: number;
}

const RANGE = 430;

/** Ferries shuttling up and down the Hooghly, bobbing gently, windows lit at night. */
export class Ferries {
  readonly group = new THREE.Group();
  private readonly ferries: Ferry[] = [];

  constructor(glow: GlowSet) {
    const windows = glow.make(0xffe3a0, 0.25, 2.2);
    const lanes = [-24, -10, 10, 24];
    lanes.forEach((lane, i) => {
      const b = new Builder('ferry');
      const hull = std(i % 2 ? 0x244a73 : 0x7a2323, 0.7);
      b.box(hull, 4.4, 1.6, 15, 0, 0.1, 0);
      b.box(std(0xf1f1ec, 0.8), 3.6, 0.2, 13, 0, 1, 0);
      b.box(std(0xf1f1ec, 0.8), 3.4, 2, 8, 0, 2, -0.5);
      b.box(windows, 3.5, 0.6, 7.4, 0, 2.3, -0.5);
      b.box(std(0xf1f1ec, 0.8), 3.6, 0.25, 8.6, 0, 3.1, -0.5);
      b.cyl(std(0x1b1b1b, 0.7), 0.5, 0.6, 2.4, 0, 4.4, -2.5, 10);
      b.box(std(0xb71c1c, 0.7), 1.1, 0.3, 1.1, 0, 5.7, -2.5);
      const dir = i % 2 === 0 ? 1 : -1;
      b.group.rotation.y = dir === 1 ? 0 : Math.PI; // bow points along travel
      const root = new THREE.Group();
      root.add(b.group);
      this.group.add(root);
      this.ferries.push({ root, lane, dir, speed: 3 + i * 0.7, offset: i * 190 });
    });
  }

  update(time: number): void {
    for (const f of this.ferries) {
      const span = RANGE * 2;
      const z = ((((time * f.speed + f.offset) % span) + span) % span) - RANGE;
      f.root.position.set(
        Math.max(-RIVER_HALF_WIDTH + 6, Math.min(RIVER_HALF_WIDTH - 6, f.lane)),
        WATER_LEVEL + 0.5 + Math.sin(time * 1.3 + f.offset) * 0.08,
        f.dir === 1 ? z : -z,
      );
      f.root.rotation.z = Math.sin(time * 0.9 + f.offset) * 0.015;
    }
  }
}
