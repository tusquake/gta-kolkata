import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';
import { OPEN_ZONES, inZone } from '../constants';
import { MeshBuilder } from '../meshBuilder';
import { posterUV, sharedPosterTexture } from '../posters';
import { mulberry32 } from '../random';
import type { RoadDef } from '../roadData';
import { densify } from '../roadGeometry';
import type { GlowSet } from './glow';

interface Pt {
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
}

/** Points along a road at ~step metres with left normal and tangent. */
export function sampleRoad(road: RoadDef, step: number, start = 0): Pt[] {
  const d = densify(road.points, 3);
  const out: Pt[] = [];
  let acc = step - start;
  for (let i = 1; i < d.length - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i + 1]!;
    acc += Math.hypot(d[i]![0] - a[0], d[i]![2] - a[2]);
    if (acc < step) continue;
    acc = 0;
    const tx = b[0] - a[0];
    const tz = b[2] - a[2];
    const l = Math.hypot(tx, tz) || 1;
    out.push({
      x: d[i]![0],
      y: d[i]![1],
      z: d[i]![2],
      nx: -tz / l,
      nz: tx / l,
      tx: tx / l,
      tz: tz / l,
    });
  }
  return out;
}

const inAnyZone = (x: number, z: number) => OPEN_ZONES.some((o) => inZone(o, x, z));
const BLUE = new THREE.Color(0x1559b8);
const WHITE = new THREE.Color(0xf4f4f0);

/** Is another road within `r` of the point (an intersection)? */
function nearJunction(roads: RoadDef[], self: RoadDef, x: number, z: number, r: number): boolean {
  for (const o of roads) {
    if (o === self) continue;
    for (let i = 0; i < o.points.length - 1; i++) {
      const a = o.points[i]!;
      const b = o.points[i + 1]!;
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / l2));
      if (Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t)) < o.width / 2 + r) return true;
    }
  }
  return false;
}

/**
 * Blue-and-white painted railings: along footpath edges of the avenues (in stretches, never at
 * junctions) and on both edges of the Howrah Bridge deck and approach ramps, plus flyover-style
 * pillars supporting the ramps. Visual only: collision is untouched.
 */
export function buildRailings(roads: RoadDef[], density = 1): THREE.Group {
  const rng = mulberry32(4711);
  const group = new THREE.Group();
  group.name = 'railings';
  type Seg = { x: number; y: number; z: number; ang: number; len: number; blue: boolean };
  const segs: Seg[] = [];
  const pillars: { x: number; z: number; h: number }[] = [];

  for (const road of roads) {
    if (road.kind === 'lane') continue;
    const bridge = road.id.includes('bridge');
    const pts = sampleRoad(road, 2.5);
    let run = 0;
    let on = false;
    pts.forEach((p, i) => {
      if (bridge) {
        // Both deck edges, entire length (deck + ramps).
        for (const side of [-1, 1]) {
          const off = 6.3 * side;
          segs.push({
            x: p.x + p.nx * off,
            y: p.y,
            z: p.z + p.nz * off,
            ang: Math.atan2(p.tx, p.tz),
            len: 2.5,
            blue: (i + (side > 0 ? 1 : 0)) % 2 === 0,
          });
        }
        if (i % 3 === 0 && Math.abs(p.x) > 58 && Math.abs(p.x) < 112 && p.y > 0.4) {
          for (const side of [-1, 1])
            pillars.push({ x: p.x + p.nx * 7.1 * side, z: p.z + p.nz * 7.1 * side, h: p.y });
        }
        return;
      }
      if (run <= 0) {
        on = rng() < 0.4 * density;
        run = 8 + Math.floor(rng() * 10);
      }
      run--;
      if (!on || p.y > 0.3 || inAnyZone(p.x, p.z) || nearJunction(roads, road, p.x, p.z, 7)) return;
      const side = i % 2 === 0 ? 1 : -1;
      const off = (road.width / 2 + 2.4) * side;
      segs.push({
        x: p.x + p.nx * off,
        y: 0.1,
        z: p.z + p.nz * off,
        ang: Math.atan2(p.tx, p.tz),
        len: 2.5,
        blue: i % 2 === 0,
      });
    });
  }

  const n = segs.length;
  const post = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 1.05, 0.1).translate(0, 0.52, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }),
    n * 2,
  );
  const rail = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, 0.07, 1).translate(0, 0, 0.5),
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }),
    n * 2,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  segs.forEach((s, i) => {
    q.setFromAxisAngle(up, s.ang);
    const dx = Math.sin(s.ang);
    const dz = Math.cos(s.ang);
    const c = s.blue ? BLUE : WHITE;
    for (const k of [0, 1]) {
      m.compose(
        new THREE.Vector3(s.x + dx * s.len * k, s.y, s.z + dz * s.len * k),
        q,
        new THREE.Vector3(1, 1, 1),
      );
      post.setMatrixAt(i * 2 + k, m);
      post.setColorAt(i * 2 + k, c);
    }
    for (const [k, h] of [0.95, 0.5].entries()) {
      m.compose(new THREE.Vector3(s.x, s.y + h, s.z), q, new THREE.Vector3(1, 1, s.len));
      rail.setMatrixAt(i * 2 + k, m);
      rail.setColorAt(i * 2 + k, s.blue ? WHITE : BLUE);
    }
  });
  post.castShadow = true;
  group.add(post, rail);

  if (pillars.length) {
    const pil = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.55, 0.7, 1, 8).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0x8d8b84, roughness: 0.95 }),
      pillars.length,
    );
    const band = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.5, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.7 }),
      pillars.length,
    );
    pillars.forEach((p, i) => {
      m.compose(
        new THREE.Vector3(p.x, 0, p.z),
        q.identity(),
        new THREE.Vector3(1, Math.max(0.5, p.h - 0.3), 1),
      );
      pil.setMatrixAt(i, m);
      m.makeTranslation(p.x, Math.max(0.5, p.h - 0.8), p.z);
      band.setMatrixAt(i, m);
      band.setColorAt(i, i % 2 ? BLUE : WHITE);
    });
    pil.castShadow = true;
    group.add(pil, band);
  }
  return group;
}

/**
 * Footpath life: flower-garland sellers (marigold strands, umbrella), newspaper stalls (coloured
 * magazines on strings), fruit hawkers and tea-kettle sellers. No tobacco or paan. All instanced.
 */
export function buildHawkers(
  roads: RoadDef[],
  density = 1,
): { group: THREE.Group; boxes: BoxDef[]; spots: { x: number; z: number }[] } {
  const rng = mulberry32(777);
  const group = new THREE.Group();
  group.name = 'hawkers';
  const boxes: BoxDef[] = [];
  type H = { x: number; z: number; ang: number; kind: number };
  const hs: H[] = [];
  for (const road of roads) {
    if (road.kind === 'lane' || road.id.includes('bridge')) continue;
    const step = road.kind === 'avenue' ? 30 : 22;
    for (const p of sampleRoad(road, step, rng() * step)) {
      if (p.y > 0.3 || rng() > 0.8 * density) continue;
      const side = rng() < 0.5 ? 1 : -1;
      const off = road.width / 2 + 1.5;
      const x = p.x + p.nx * side * off;
      const z = p.z + p.nz * side * off;
      if (inAnyZone(x, z) || nearJunction(roads, road, x, z, 6)) continue;
      hs.push({ x, z, ang: Math.atan2(-p.nx * side, -p.nz * side), kind: Math.floor(rng() * 4) });
    }
  }
  const n = hs.length;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const std = (c: number, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const mat = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.06, 1.2), std(0x9a4a2a), n);
  const umbrella = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.4, 0.55, 8).translate(0, 2.3, 0),
    std(0xffffff, 0.8),
    n,
  );
  const umPole = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.3, 4).translate(0, 1.15, 0),
    std(0x4a3b2a),
    n,
  );
  const seller = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.26, 0.65, 7).translate(0, 0.5, 0.0),
    std(0xffffff),
    n,
  );
  const head = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.13, 7, 5).translate(0, 1.05, 0),
    std(0x8d5a3a),
    n,
  );
  const piles = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.2, 0),
    std(0xffffff),
    n * 4,
  );
  const garl = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.075, 5, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    n * 18,
  );
  const mags = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.4, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    n * 8,
  );
  const palette = [0xf59e0b, 0xffc61a, 0xe8344e, 0xff7a1a, 0xf7d33a];
  const fruit = [0xf57c00, 0xe53935, 0x8bc34a, 0xfdd835, 0xff9800];
  const cloth = [0x9a4a2a, 0x2f6b8a, 0x6a2c70, 0x2e7d32, 0xb71c1c];
  const umb = [0xc62828, 0x1565c0, 0xf9a825, 0x2e7d32, 0xffffff, 0xd81b60];
  const body = [0xf1ead8, 0x8aa0c0, 0xc86a4a, 0x6a8a5a];
  const spots: { x: number; z: number }[] = [];
  hs.forEach((h, i) => {
    spots.push({ x: h.x, z: h.z });
    q.setFromAxisAngle(up, h.ang);
    const at = (lx: number, y: number, lz: number) =>
      new THREE.Vector3(lx, 0, lz).applyQuaternion(q).add(new THREE.Vector3(h.x, y, h.z));
    m.compose(at(0, 0.03, 0), q, new THREE.Vector3(1, 1, 1));
    mat.setMatrixAt(i, m);
    mat.setColorAt(i, new THREE.Color(cloth[Math.floor(rng() * cloth.length)]!));
    const hasUm = h.kind !== 1;
    m.compose(at(0, 0, -0.5), q, new THREE.Vector3(hasUm ? 1 : 0, hasUm ? 1 : 0, hasUm ? 1 : 0));
    umbrella.setMatrixAt(i, m);
    umPole.setMatrixAt(i, m);
    umbrella.setColorAt(i, new THREE.Color(umb[Math.floor(rng() * umb.length)]!));
    m.compose(at(0, 0.05, -0.25), q, new THREE.Vector3(1, 1, 1));
    seller.setMatrixAt(i, m);
    seller.setColorAt(i, new THREE.Color(body[Math.floor(rng() * body.length)]!));
    head.setMatrixAt(i, m);
    for (let k = 0; k < 4; k++) {
      m.compose(at(-0.6 + k * 0.4, 0.2, 0.28), q, new THREE.Vector3(1, 1, 1));
      piles.setMatrixAt(i * 4 + k, m);
      const c = h.kind === 0 ? palette : fruit;
      piles.setColorAt(i * 4 + k, new THREE.Color(c[Math.floor(rng() * c.length)]!));
    }
    for (let k = 0; k < 18; k++) {
      // Marigold garlands hang from the umbrella rim (kind 0); other kinds hide them.
      const s = Math.floor(k / 6);
      const t = (k % 6) / 5;
      const show = h.kind === 0 ? 1 : 0;
      m.compose(at(-0.9 + s * 0.9, 2.1 - t * 0.9, 0.3), q, new THREE.Vector3(show, show, show));
      garl.setMatrixAt(i * 18 + k, m);
      garl.setColorAt(i * 18 + k, new THREE.Color(palette[(k + s) % palette.length]!));
    }
    for (let k = 0; k < 8; k++) {
      const show = h.kind === 1 ? 1 : 0;
      m.compose(
        at(-0.8 + (k % 4) * 0.5, 1.4 + Math.floor(k / 4) * 0.45, 0.6),
        q,
        new THREE.Vector3(show, show, show),
      );
      mags.setMatrixAt(i * 8 + k, m);
      mags.setColorAt(
        i * 8 + k,
        new THREE.Color([0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xffffff, 0xec407a][k % 6]!),
      );
    }
    boxes.push({ x: h.x, y: 0.5, z: h.z, hx: 0.9, hy: 0.5, hz: 0.9 });
  });
  for (const mesh of [mat, umbrella, umPole, seller, head, piles, garl, mags]) group.add(mesh);
  return { group, boxes, spots };
}

/** Roadside hoardings with hand-painted film posters on two posts, lit at night. */
export function buildHoardings(roads: RoadDef[], glow: GlowSet): THREE.Group {
  const rng = mulberry32(31);
  const b = new MeshBuilder();
  const white = new THREE.Color(1, 1, 1);
  const dark = new THREE.Color(0x2a2a2e);
  for (const road of roads) {
    if (!['avenue', 'street'].includes(road.kind) || road.id.includes('bridge')) continue;
    for (const p of sampleRoad(road, 70, rng() * 70)) {
      if (p.y > 0.3 || inAnyZone(p.x, p.z)) continue;
      const side = rng() < 0.5 ? 1 : -1;
      const off = road.width / 2 + 3.4;
      const cx = p.x + p.nx * side * off;
      const cz = p.z + p.nz * side * off;
      if (inAnyZone(cx, cz) || nearJunction(roads, road, cx, cz, 8)) continue;
      // Board faces the road; local axes: along the road (tx,tz), outward-to-road (-nx*side).
      const fx = -p.nx * side;
      const fz = -p.nz * side;
      const w = 7.5;
      const h = 3.1;
      const y0 = 3.2;
      const P = (s: number, y: number, o: number): [number, number, number] => [
        cx + p.tx * s + fx * o,
        y,
        cz + p.tz * s + fz * o,
      ];
      const film = Math.floor(rng() * 8);
      for (let k = 0; k < 3; k++) {
        const s0 = -w / 2 + k * (w / 3);
        const s1 = s0 + w / 3 - 0.08;
        const uv = posterUV('film', (film + k * 3) % 8);
        const sgn = fx * p.tz - fz * p.tx > 0 ? 1 : -1; // winding so the front faces the road
        const c: [
          [number, number, number],
          [number, number, number],
          [number, number, number],
          [number, number, number],
        ] =
          sgn > 0
            ? [P(s0, y0, 0.06), P(s1, y0, 0.06), P(s1, y0 + h, 0.06), P(s0, y0 + h, 0.06)]
            : [P(s1, y0, 0.06), P(s0, y0, 0.06), P(s0, y0 + h, 0.06), P(s1, y0 + h, 0.06)];
        b.quadAuto(
          c,
          [
            [uv[0], uv[1]],
            [uv[2], uv[1]],
            [uv[2], uv[3]],
            [uv[0], uv[3]],
          ],
          white,
        );
      }
      // Frame backing and two posts (axis-aligned approximations: thin boxes).
      for (const s of [-w / 2 + 0.2, w / 2 - 0.2]) {
        const [px, , pz] = P(s, 0, -0.2);
        b.solid([px - 0.12, 0, pz - 0.12], [px + 0.12, y0 + h, pz + 0.12], dark);
      }
    }
  }
  const group = new THREE.Group();
  group.name = 'hoardings';
  const geo = b.build();
  if (!geo) return group;
  const mat = new THREE.MeshBasicMaterial({
    map: sharedPosterTexture(),
    vertexColors: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  glow.track(mat, 0.7, 1.3);
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return group;
}

/** Small roadside neighbourhood shrines: whitewashed plinth, vermilion stone, marigolds, a diya. */
export function buildRoadShrines(
  roads: RoadDef[],
  glow: GlowSet,
): { group: THREE.Group; boxes: BoxDef[] } {
  const rng = mulberry32(108);
  const spots: { x: number; z: number }[] = [];
  for (const road of roads) {
    if (road.kind === 'lane' || road.id.includes('bridge')) continue;
    for (const p of sampleRoad(road, 95, rng() * 95)) {
      const side = rng() < 0.5 ? 1 : -1;
      const off = road.width / 2 + 2.4;
      const x = p.x + p.nx * side * off;
      const z = p.z + p.nz * side * off;
      if (p.y > 0.3 || inAnyZone(x, z) || nearJunction(roads, road, x, z, 7)) continue;
      spots.push({ x, z });
    }
  }
  const n = spots.length;
  const m = new THREE.Matrix4();
  const std = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
  const base = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 0.5, 1.1).translate(0, 0.25, 0),
    std(0xf0ead8),
    n,
  );
  const body = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.8, 0.9, 0.7).translate(0, 0.95, 0),
    std(0xc8452a),
    n,
  );
  const roof = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.75, 0.55, 4).rotateY(Math.PI / 4).translate(0, 1.67, 0),
    std(0xb8603a),
    n,
  );
  const garl = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.28, 0.05, 5, 10).rotateX(Math.PI / 2).translate(0, 1.05, 0.0),
    std(0xf59e0b),
    n,
  );
  const diya = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 6, 4),
    glow.make(0xffb347, 0.8, 3),
    n,
  );
  const boxes: BoxDef[] = [];
  spots.forEach((s, i) => {
    m.makeTranslation(s.x, 0, s.z);
    base.setMatrixAt(i, m);
    body.setMatrixAt(i, m);
    roof.setMatrixAt(i, m);
    garl.setMatrixAt(i, m);
    m.makeTranslation(s.x, 0.58, s.z + 0.5);
    diya.setMatrixAt(i, m);
    boxes.push({ x: s.x, y: 1, z: s.z, hx: 0.55, hy: 1, hz: 0.55 });
  });
  const group = new THREE.Group();
  group.name = 'road-shrines';
  for (const mesh of [base, body, roof, garl, diya]) group.add(mesh);
  return { group, boxes };
}
