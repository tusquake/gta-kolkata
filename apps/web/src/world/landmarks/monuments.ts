import * as THREE from 'three';
import { SITES } from '../constants';
import { Builder, std } from './builder';
import type { GlowSet } from './glow';

/** Victoria Memorial inspired marble hall on the Maidan, with portico, domes and a reflecting pool. */
export function buildVictoria(glow: GlowSet): Builder {
  const b = new Builder('victoria');
  const { x, z } = SITES.victoria;
  const marble = std(0xd9d3c0, 0.6);
  const shade = std(0xd9d4c4, 0.7);
  const dark = std(0x2a2f36, 0.5);
  const gold = glow.make(0xffc94a, 0.9, 1.6);
  const lawn = std(0x4f7a3a, 1);

  b.box(lawn, 118, 0.1, 118, x, 0.06, z); // the Maidan lawn
  b.box(shade, 54, 2, 38, x, 1, z, true); // platform
  b.box(marble, 38, 14, 26, x, 9, z, true); // main hall
  b.box(marble, 24, 4, 28, x, 5, z + 1, false); // lower wings
  // Portico: columns and pediment on the south face.
  for (let i = 0; i < 8; i++) b.cyl(marble, 0.6, 0.7, 10, x - 9.8 + i * 2.8, 7, z + 15.5);
  b.box(marble, 24, 1.4, 3, x, 12.7, z + 15.5);
  const ped = b.cone(marble, 13, 4, x, 15.4, z + 15.5, 3);
  ped.rotation.set(Math.PI / 2, 0, 0);
  ped.scale.set(1, 0.35, 1);
  ped.rotation.y = Math.PI;
  // Arched openings (dark panels) along the long faces.
  for (let i = -3; i <= 3; i++) {
    b.box(dark, 2, 5, 0.3, x + i * 4.6, 7, z + 13.1);
    b.box(dark, 2, 5, 0.3, x + i * 4.6, 7, z - 13.1);
  }
  // Central dome on a drum, four corner domes, spire and a golden angel.
  b.cyl(marble, 7.5, 7.5, 6, x, 19, z);
  b.dome(marble, 7.5, x, 22, z, 1.1);
  b.cyl(marble, 0.6, 1, 3, x, 31, z);
  b.sphere(gold, 0.9, x, 33, z);
  for (const [dx, dz] of [
    [-17, -11],
    [17, -11],
    [-17, 11],
    [17, 11],
  ] as const) {
    b.cyl(marble, 2.6, 2.8, 14, x + dx, 8, z + dz);
    b.dome(marble, 2.8, x + dx, 15, z + dz, 1.1);
  }
  // Reflecting pool in front.
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1d3b4a, roughness: 0.04, metalness: 0.2 }),
  );
  pool.position.set(x, 0.2, z + 36);
  pool.receiveShadow = true;
  b.group.add(pool);
  return b;
}

/** Garden-ground cricket stadium: three terrace rings, pitch and four floodlight towers. */
export function buildStadium(glow: GlowSet): Builder {
  const b = new Builder('stadium');
  const { x, z } = SITES.stadium;
  const seats = [std(0x1d4f9c, 0.7), std(0xd8d6ce, 0.7)];
  const rings: [number, number, number, number, number][] = [
    // innerRx, innerRz, outerRx, outerRz, height
    [31, 17, 38, 22, 3],
    [38, 22, 43, 26, 6],
    [43, 26, 47, 30, 9],
  ];
  rings.forEach(([irx, irz, orx, orz, h], i) => {
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, orx, orz, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absellipse(0, 0, irx, irz, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: false,
      curveSegments: 40,
    });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, i % 2 ? seats[1]! : seats[0]!);
    m.position.set(x, 0, z);
    m.castShadow = m.receiveShadow = true;
    b.group.add(m);
  });
  // Outer wall + terrace edge colliders (long stands and the two ends).
  for (const s of [-1, 1]) {
    b.boxes.push({ x, y: 4.5, z: z + s * 26, hx: 40, hy: 4.5, hz: 4 });
    b.boxes.push({ x: x + s * 42, y: 4.5, z, hx: 4, hy: 4.5, hz: 14 });
  }
  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 1 }),
  );
  grass.scale.set(30, 1, 16);
  grass.position.set(x, 0.08, z);
  grass.receiveShadow = true;
  b.group.add(grass);
  b.box(std(0xd8c690, 1), 3, 0.05, 20, x, 0.12, z); // the pitch strip
  // Floodlight towers: tall poles with glowing lamp banks (bloom at night).
  const lamp = glow.make(0xfff4d6, 0.7, 3.2);
  for (const [dx, dz] of [
    [-40, -30],
    [40, -30],
    [-40, 30],
    [40, 30],
  ] as const) {
    b.cyl(std(0x888b90, 0.5, 0.6), 0.5, 0.8, 34, x + dx, 17, z + dz, 8);
    b.box(lamp, 7, 3.5, 0.6, x + dx, 35, z + dz);
  }
  return b;
}

/** Science City inspired dome: silver hemisphere on a glazed ring building. */
export function buildScienceCity(glow: GlowSet): Builder {
  const b = new Builder('science-city');
  const { x, z } = SITES.scienceCity;
  const silver = std(0xc9d2da, 0.25, 0.85);
  const glass = glow.make(0x6fc7ff, 0.5, 1.3);
  b.cyl(std(0xaaa89f, 1), 44, 44, 0.2, x, 0.1, z, 40); // plaza disc
  b.cyl(std(0x8f9aa5, 0.5, 0.4), 26, 28, 10, x, 5, z, 32); // ring building
  b.boxes.push({ x, y: 7, z, hx: 25, hy: 7, hz: 25 });
  b.cyl(glass, 26.2, 26.2, 2.2, x, 6, z, 32); // glowing window band
  b.dome(silver, 22, x, 10, z, 0.9);
  b.cyl(std(0xcfcdc4, 0.4, 0.6), 0.5, 0.8, 12, x, 36, z);
  // Entrance canopy and three exhibit pods.
  b.box(std(0xff7a2f, 0.6), 14, 0.8, 8, x, 7, z + 32);
  for (const [dx, dz] of [
    [-32, -14],
    [-34, 8],
    [34, -10],
  ] as const) {
    b.sphere(silver, 5, x + dx, 5, z + dz);
    b.boxes.push({ x: x + dx, y: 5, z: z + dz, hx: 4.5, hy: 5, hz: 4.5 });
  }
  return b;
}

/** Princep Ghat inspired pier: timber jetty into the Hooghly with a columned pavilion. */
export function buildPrincepGhat(): Builder {
  const b = new Builder('princep-ghat');
  const { x, z } = SITES.princep; // x = river edge
  const wood = std(0x6b4a2f, 0.95);
  const stone = std(0xe6dfcf, 0.7);
  // Jetty deck from the quay out over the water.
  b.box(wood, 34, 0.5, 8, x - 17, 0.15, z, true);
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) b.cyl(wood, 0.25, 0.25, 4.5, x - 2 - i * 4, -2, z + s * 3.6, 6);
  // Pavilion at the end: base, columns, entablature and a shallow pediment.
  const px = x - 28;
  b.box(stone, 12, 0.8, 8, px, 0.8, z);
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) b.cyl(stone, 0.35, 0.4, 5, px - 5 + i * 2, 3.7, z + s * 3.2, 10);
  b.box(stone, 12.4, 0.8, 8.4, px, 6.5, z, false);
  const roof = b.cone(std(0xb5584a, 0.8), 6.8, 2.2, px, 8, z, 4);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.85);
  b.boxes.push({ x: px, y: 3, z, hx: 6, hy: 3, hz: 4 });
  return b;
}
