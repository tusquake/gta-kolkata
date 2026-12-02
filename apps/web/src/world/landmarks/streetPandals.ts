import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';
import { mulberry32 } from '../random';
import { ROAD_WIDTH, type RoadDef } from '../roadData';
import { PANDAL_SITES, type PandalSite } from '../pandalSites';
import { Builder, std } from './builder';
import type { GlowSet } from './glow';

const BULB_COLORS = [0xffd27a, 0xff9a4a, 0xffe9a8, 0xff6fb1, 0x7ad7ff].map(
  (c) => new THREE.Color(c),
);

interface Mats {
  red: THREE.Material;
  cream: THREE.Material;
  maroon: THREE.Material;
  bamboo: THREE.Material;
  skin: THREE.Material;
  sari: THREE.Material;
  lion: THREE.Material;
  dark: THREE.Material;
  gold: THREE.Material;
  stripes: THREE.Material[];
  cloth: THREE.Material[];
}

/** Ten-armed Durga on a lion, facing +z in the builder's local frame. */
function idol(b: Builder, m: Mats, z: number): void {
  b.box(m.gold, 5, 0.9, 3.2, 0, 1.1, z);
  b.cyl(m.sari, 0.7, 1.15, 2.8, 0, 2.9, z, 10);
  b.sphere(m.skin, 0.55, 0, 4.7, z);
  b.cyl(m.gold, 1.2, 1.2, 0.1, 0, 4.85, z - 0.3, 20).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 9 - 0.5) * Math.PI * 1.15;
    const arm = b.box(m.skin, 0.13, 1.9, 0.13, Math.sin(a) * 1.2, 3.7 + Math.cos(a) * 0.7, z);
    arm.rotation.z = -a;
  }
  b.box(m.lion, 2, 0.9, 1, -2.1, 1.7, z + 0.2);
  b.sphere(m.lion, 0.5, -2.9, 2.1, z + 0.2);
  b.box(m.sari, 1.6, 0.4, 0.8, 2.1, 1.6, z + 0.2); // the demon, defeated
}

/**
 * Walk-in hall shared by every theme (local frame, front = +z, open): a back wall, two side walls,
 * a cloth ceiling, a lit shrine panel and the idol on a podium inside. Themes add the roof.
 */
function hall(b: Builder, m: Mats): void {
  b.box(m.red, 12.4, 6.5, 0.4, 0, 3.25, -5.6);
  for (const x of [-6, 6]) b.box(m.red, 0.4, 6.5, 6.4, x, 3.25, -2.6);
  const ceil = b.box(m.cloth[0]!, 12, 0.06, 6.4, 0, 6.4, -2.6);
  ceil.castShadow = false;
  b.box(m.dark, 8, 4.6, 0.1, 0, 3.4, -5.3); // glowing shrine backdrop
  for (const x of [-5.8, 5.8]) b.cyl(m.bamboo, 0.2, 0.22, 6.5, x, 3.25, 0.5, 6);
  b.box(m.bamboo, 12, 0.18, 0.18, 0, 6.5, 0.5);
  idol(b, m, -3.6);
}

function templePandal(b: Builder, m: Mats): void {
  hall(b, m);
  b.box(m.cream, 10, 3.2, 5.2, 0, 8.2, -2.8);
  b.box(m.red, 7.2, 2.8, 3.6, 0, 11.2, -2.8);
  b.cone(m.gold, 4.2, 5.5, 0, 14.3, -2.8, 4).rotation.y = Math.PI / 4;
  b.sphere(m.gold, 0.5, 0, 17.4, -2.8);
}

function pagodaPandal(b: Builder, m: Mats): void {
  hall(b, m);
  for (let i = 0; i < 4; i++) {
    const w = 12.2 - i * 2.4;
    b.box(m.stripes[i % m.stripes.length]!, w, 1.7, Math.min(w, 6.4), 0, 7.4 + i * 1.7, -2.6);
  }
  b.cone(m.gold, 1.5, 3, 0, 15, -2.6, 4);
}

function rajbariPandal(b: Builder, m: Mats): void {
  hall(b, m);
  for (let i = -2; i <= 2; i++) b.cyl(m.cream, 0.35, 0.4, 6.4, i * 2.5, 3.2, 0.9, 10);
  b.box(m.maroon, 12.8, 0.9, 7, 0, 7, -2.6);
  b.dome(m.gold, 3.4, 0, 7.4, -2.6, 0.9);
  b.dome(m.red, 1.4, -4.6, 7.4, -2.6);
  b.dome(m.red, 1.4, 4.6, 7.4, -2.6);
}

/**
 * Neighbourhood Durga Puja pandals beside the main roads: three original themes, a toran gate
 * over the road in front of each, bamboo front, cloth awning and fairy lights that come on at
 * night through the shared GlowSet.
 */
export function buildStreetPandals(
  glow: GlowSet,
  roads: RoadDef[],
  sites: readonly PandalSite[] = PANDAL_SITES,
): { group: THREE.Group; boxes: BoxDef[] } {
  const group = new THREE.Group();
  group.name = 'street-pandals';
  const boxes: BoxDef[] = [];
  const rng = mulberry32(99);
  const m: Mats = {
    red: std(0x9b1c1c, 0.8),
    cream: std(0xd9ceb4, 0.8),
    maroon: std(0x6a1d2a, 0.9),
    bamboo: std(0xb78a4a, 0.9),
    skin: glow.make(0xd9843c, 0.85, 1.2),
    sari: glow.make(0xc4162a, 0.85, 1.1),
    lion: std(0xd4a017, 0.8),
    dark: glow.make(0x9a4a14, 0.3, 1.0),
    gold: glow.make(0xffc94a, 0.9, 1.5),
    stripes: [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xfb8c00].map((c) => std(c, 0.8)),
    cloth: [0xe53935, 0xfdd835, 0x1e88e5, 0xffffff].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }),
    ),
  };
  const bulbMat = glow.make(0xffffff, 0.35, 2.2);
  const bulbPts: [number, number, number][] = [];
  const strand = (a: THREE.Vector3, c: THREE.Vector3, n: number, sag: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      bulbPts.push([
        a.x + (c.x - a.x) * t,
        a.y + (c.y - a.y) * t - Math.sin(t * Math.PI) * sag,
        a.z + (c.z - a.z) * t,
      ]);
    }
  };

  for (const site of sites) {
    const root = new THREE.Group();
    root.name = site.id;
    // Local frame: +z = towards the road (the front), +x = along the road.
    const fx = -site.nx;
    const fz = -site.nz;
    root.position.set(site.x, 0, site.z);
    root.rotation.y = Math.atan2(fx, fz);
    const b = new Builder(site.id);
    b.box(m.maroon, 13, 0.06, 11, 0, 0.05, 0.5); // carpet
    ({ temple: templePandal, pagoda: pagodaPandal, rajbari: rajbariPandal })[site.theme](b, m);
    // Bamboo rail at the front with a cloth awning above the opening.
    b.box(m.bamboo, 12.5, 0.12, 0.12, 0, 1.0, 4.6);
    b.box(m.bamboo, 12.5, 0.12, 0.12, 0, 0.5, 4.6);
    const awning = b.box(m.cloth[Math.floor(rng() * m.cloth.length)]!, 12, 0.08, 4, 0, 5.2, 2.6);
    awning.rotation.x = -0.12;
    root.add(b.group);

    // Fairy lights along the front edge and the awning, in world coordinates.
    const toWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(lx, ly, lz)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y)
        .add(new THREE.Vector3(site.x, 0, site.z));
    strand(toWorld(-6, 5.6, 4.6), toWorld(6, 5.6, 4.6), 22, 0.9);
    strand(toWorld(-5.8, 6.1, 0.5), toWorld(5.8, 6.1, 0.5), 22, 0.6);
    strand(toWorld(-5.8, 6.1, -2.6), toWorld(5.8, 6.1, -2.6), 20, 0.5);
    group.add(root);

    // Walk-in hall: solid back and side walls only (axis-aligned; the front stays open).
    const wall = (lx: number, lz: number, lw: number, ld: number): void => {
      const c = toWorld(lx, 0, lz);
      const swap = Math.abs(fz) < 0.5;
      boxes.push({
        x: c.x,
        y: 3.25,
        z: c.z,
        hx: (swap ? ld : lw) / 2,
        hy: 3.25,
        hz: (swap ? lw : ld) / 2,
      });
    };
    wall(0, -5.6, 12.4, 0.4);
    wall(-6, -2.6, 0.4, 6.4);
    wall(6, -2.6, 0.4, 6.4);

    // Toran gate over the road in front of the pandal: two pillars, a high beam, bulbs.
    const road = roads.find((r) => r.id === site.road);
    const half = (road?.width ?? ROAD_WIDTH.avenue) / 2;
    const gate = new Builder(`${site.id}-gate`);
    const dist = half + 10; // site centre -> road centre
    // Shifted 9 m along the road so a pillar never stands in front of the pandal entrance.
    const cx = site.x + fx * dist - site.nz * 9;
    const cz = site.z + fz * dist + site.nx * 9;
    // Gate beam runs across the road, i.e. along the site normal.
    const gx = site.nx;
    const gz = site.nz;
    const span = half + 1.4;
    const colour = std(0xb91c1c, 0.8);
    for (const sgn of [-1, 1]) {
      const px = cx + gx * span * sgn;
      const pz = cz + gz * span * sgn;
      gate.cyl(m.bamboo, 0.28, 0.34, 8.6, px, 4.3, pz, 8);
      gate.cyl(m.gold, 0.5, 0.4, 0.6, px, 8.8, pz, 8);
      boxes.push({ x: px, y: 4.3, z: pz, hx: 0.35, hy: 4.3, hz: 0.35 });
    }
    const alongX = Math.abs(gx) > 0.5; // beam runs along the site normal
    gate.box(colour, alongX ? span * 2 : 0.6, 0.9, alongX ? 0.6 : span * 2, cx, 8.4, cz);
    const crown = gate.box(m.gold, 0.8, 1.6, 0.8, cx, 9.6, cz);
    crown.rotation.y = Math.PI / 4;
    group.add(gate.group);
    strand(
      new THREE.Vector3(cx + gx * span, 8.0, cz + gz * span),
      new THREE.Vector3(cx - gx * span, 8.0, cz - gz * span),
      26,
      1.4,
    );
  }

  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.2, 6, 5),
    bulbMat,
    bulbPts.length,
  );
  const mat4 = new THREE.Matrix4();
  bulbPts.forEach((p, i) => {
    mat4.makeTranslation(p[0], p[1], p[2]);
    bulbs.setMatrixAt(i, mat4);
    bulbs.setColorAt(i, BULB_COLORS[Math.floor(rng() * BULB_COLORS.length)]!);
  });
  group.add(bulbs);
  return { group, boxes };
}
