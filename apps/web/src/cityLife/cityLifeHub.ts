/**
 * CityLifeHub: round-3 city life in one place (like people/peopleHub.ts). game.ts builds it and calls
 * `update(dt)` once per frame. Systems: CL01 river life, CL02 dawn markets, CL03 dogs and cows,
 * CL04 washing lines and balcony people, CL05 Maidan joggers and yoga, CL06 monsoon waterlogging.
 *
 * Everything is drawn with one shared PartsBatch (three instanced meshes), two instanced meshes for
 * the water sheets and ripples, and at most MAX_FIGURES pooled CharacterModels that only exist near
 * the player. The rules live in the pure modules next to this file.
 */
import * as THREE from 'three';
import { CharacterModel, type Pose } from '../characters/characterModel';
import type { Route } from '../npc/route';
import type { RoadHint } from '../npc/traffic';
import { PartsBatch } from '../people/partsBatch';
import { WATER_LEVEL } from '../world/constants';
import {
  cowHintSpeed,
  cowsOut,
  makeCow,
  makeDog,
  stepCow,
  stepDog,
  type Cow,
  type Dog,
} from './animals';
import {
  balconyAct,
  balconyPose,
  balconySlot,
  clothSway,
  laundryOut,
  lineSag,
  washingLine,
  type BalconySlot,
  type WashingLine,
} from './laundry';
import {
  loopDistance,
  maidanPlan,
  rectLoop,
  yogaPose,
  yogaSlot,
  JOG_SPEED,
  WALK_SPEED,
} from './maidan';
import { marketActivity, marketLayout, marketPose, type MarketSpot } from './markets';
import {
  BOATS,
  GARLANDS_PER_GHAT,
  GHATS,
  batherAct,
  batherCount,
  batherSlot,
  boatOut,
  boatPose,
  garlandPos,
  garlandRate,
} from './riverLife';
import { pickSpots, seeded, type RoadSample } from './shared';
import {
  depthFrac,
  floodSpotFrom,
  inFlood,
  litterAmount,
  trafficWadeSpeed,
  wadeDrag,
  waterDepth,
  type FloodSpot,
} from './waterlog';

export interface CityLifeDeps {
  routes: Route[];
  traffic: {
    hints: RoadHint[];
    nearest(x: number, z: number): { x: number; z: number; v: number } | null;
  };
  focus(): { x: number; z: number };
  onFoot(): boolean;
  /** The player's vehicle (position and speed) while driving. */
  bumper(): { x: number; z: number; speed: number } | null;
  /** Player's own walking speed (m/s). */
  walkSpeed(): number;
  hour(): number;
  rain(): number;
  /** How soaked the ground is, 0..1 (world.wet). */
  wet(): number;
  /** Bleeds speed off the player's vehicle: v *= exp(-k dt). */
  dragVehicle(k: number, dt: number): void;
  rng?: () => number;
}

/** Most pooled, animated figures this hub ever shows at once. */
export const MAX_FIGURES = 36;

interface RoadPoint extends RoadSample {
  route: Route;
  s: number;
  y: number;
  heading: number;
}

/** Maidan: the memorial gardens: a yoga lawn on the south side and a loop path inside the grounds. */
const MAIDAN = { x: 210, z: 100, yogaX: 210, yogaZ: 140, hx: 54, hz: 54 };

const COW_COLORS = [0xf0ece0, 0xb9a58a, 0x6b5a48, 0xe3d6c0];
const DOG_COLORS = [0xb89466, 0x6b4f35, 0xd8cdb4, 0x3b342d];
const FOCUS_RANGE = 90;

const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

export class CityLifeHub {
  readonly group = new THREE.Group();
  private readonly parts = new PartsBatch(900, 24, 520);
  private readonly rng: () => number;
  private readonly figures = new Map<string, CharacterModel>();
  private used = new Set<string>();
  private time = 0;
  private readonly pts: RoadPoint[] = [];

  private readonly lines: WashingLine[] = [];
  private readonly balconies: BalconySlot[] = [];
  private readonly dogs: { d: Dog; color: number; speedSeen: number }[] = [];
  private readonly cows: { c: Cow; point: RoadPoint; color: number }[] = [];
  private readonly markets: (MarketSpot & { y: number })[] = [];

  private readonly floods: { spot: FloodSpot; point: RoadPoint; depth: number; hint: RoadHint }[] =
    [];
  private readonly sheets: THREE.InstancedMesh;
  private readonly ripples: THREE.InstancedMesh;
  private readonly splashes: { x: number; z: number; y: number; t: number }[] = [];
  private splashCool = 0;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v3 = new THREE.Vector3();
  private readonly s3 = new THREE.Vector3();
  private readonly col = new THREE.Color();

  constructor(private readonly d: CityLifeDeps) {
    this.rng = d.rng ?? Math.random;
    this.group.name = 'city-life';
    this.group.add(this.parts.group);
    this.buildPoints();
    this.buildStatic();

    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0x6a6a4c,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.sheets = new THREE.InstancedMesh(flat, sheetMat, 6);
    this.sheets.count = 0;
    this.sheets.frustumCulled = false;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const ring = new THREE.RingGeometry(0.82, 1, 20).rotateX(-Math.PI / 2);
    this.ripples = new THREE.InstancedMesh(ring, ringMat, 6 * 3);
    this.ripples.count = 0;
    this.ripples.frustumCulled = false;
    this.ripples.setColorAt(0, this.col.set(0xffffff));
    this.group.add(this.sheets, this.ripples);
  }

  // ---- placement (runs once) ---------------------------------------------------------------

  private buildPoints(): void {
    for (const route of this.d.routes) {
      if (!route.closed) continue;
      for (let s = 20; s < route.length - 20; s += 8) {
        const c = route.at(s);
        const a = route.at(s - 9);
        const b = route.at(s + 9);
        if (Math.abs(a.tx * b.tz - a.tz * b.tx) > 0.02) continue; // straight stretches only
        this.pts.push({
          route,
          s,
          x: c.x,
          z: c.z,
          tx: c.tx,
          tz: c.tz,
          half: c.half,
          y: c.y,
          heading: c.heading,
        });
      }
    }
  }

  private pick(o: Parameters<typeof pickSpots>[1]): RoadPoint[] {
    return pickSpots(this.pts, o) as RoadPoint[];
  }

  private buildStatic(): void {
    const rng = seeded(20260905);
    for (const [i, p] of this.pick({ maxHalf: 3.8, minGap: 70, max: 10, rng }).entries())
      this.lines.push(washingLine(p, 1000 + i));
    const narrow = this.pick({ maxHalf: 4.4, minGap: 45, max: 14, rng });
    narrow.forEach((p, i) => this.balconies.push(balconySlot(p, i % 2 ? 1 : -1)));
    for (const [i, p] of this.pick({ maxHalf: 6, minGap: 60, max: 14, rng }).entries()) {
      const d = makeDog(p.x + p.tz * (p.half + 1.8), p.z - p.tx * (p.half + 1.8), rng);
      this.dogs.push({ d, color: DOG_COLORS[i % DOG_COLORS.length]!, speedSeen: 0 });
    }
    for (const [i, p] of this.pick({ maxHalf: 4.6, minGap: 120, max: 5, rng }).entries()) {
      const lane = { x: p.x - p.tz * 1.6, z: p.z + p.tx * 1.6 };
      const kerbOff = p.half + 1.6;
      const kerb = { x: p.x + p.tz * kerbOff, z: p.z - p.tx * kerbOff };
      this.cows.push({
        c: makeCow(lane, kerb, p.heading + Math.PI / 2, rng),
        point: p,
        color: COW_COLORS[i % COW_COLORS.length]!,
      });
    }
    // Dawn markets on the pavement nearest two riverside anchors (near Mullick Ghat and Strand Road).
    const anchors: { id: string; kind: 'flower' | 'fish'; x: number; z: number }[] = [
      { id: 'flower-mullick', kind: 'flower', x: 101, z: 238 },
      { id: 'fish-strand', kind: 'fish', x: 40, z: -70 },
    ];
    for (const a of anchors) {
      let best: RoadPoint | null = null;
      for (const p of this.pts) if (!best || dist2(p, a) < dist2(best, a)) if (p.half < 8) best = p;
      if (!best) continue;
      // The riverside pavement (the side facing the river centre line).
      const side = (0 - best.x) * best.tz >= 0 ? 1 : -1;
      const off = (best.half + 2) * side;
      this.markets.push({
        id: a.id,
        kind: a.kind,
        x: best.x + best.tz * off,
        z: best.z - best.tx * off,
        heading: best.heading,
        y: best.y,
      });
    }
    // Six low-lying streets that hold water in a monsoon downpour.
    const lows = this.pick({ minHalf: 3, minGap: 150, max: 6, rng });
    lows.forEach((p, i) => {
      const spot = floodSpotFrom(p, i < 2 ? 1 : 0.5 + rng() * 0.45);
      this.floods.push({
        spot,
        point: p,
        depth: 0,
        hint: { route: p.route, s: p.s, v: 9, length: 2 },
      });
    });
  }

  // ---- pooled figures --------------------------------------------------------------------

  private figure(
    key: string,
    x: number,
    y: number,
    z: number,
    heading: number,
    pose: Pose | null,
    speed: number,
    dt: number,
    near: boolean,
  ): void {
    let m = this.figures.get(key);
    if (!m) {
      if (this.figures.size >= MAX_FIGURES) return;
      m = CharacterModel.random(this.rng);
      this.group.add(m.root);
      this.figures.set(key, m);
    }
    this.used.add(key);
    m.root.visible = true;
    m.root.position.set(x, y, z);
    m.root.rotation.y = heading;
    m.setDetail(near);
    m.setPose(pose);
    m.animate(dt, speed, false);
  }

  // ---- parts: animals, boats, garlands, laundry, props -------------------------------------

  private drawDog(e: { d: Dog; color: number }, y: number): void {
    const P = this.parts;
    const d = e.d;
    const f = d.heading;
    const sx = Math.sin(f);
    const cz = Math.cos(f);
    const at = (u: number, v: number) => ({ x: d.x + sx * u + cz * v, z: d.z + cz * u - sx * v });
    const lying = d.state === 'sleep' || (d.state === 'idle' && d.headUp < 0.7);
    const h = lying ? 0.17 : 0.3;
    const b = at(0, 0);
    P.addBox(b.x, y + h + 0.1, b.z, 0.26, 0.24, 0.62, f, e.color);
    const hd = at(0.4, 0);
    const hy = y + 0.12 + 0.2 * d.headUp + (lying ? 0.1 : 0.22);
    P.addBox(hd.x, hy, hd.z, 0.17, 0.17, 0.2, f, e.color);
    const sn = at(0.52, 0);
    P.addBox(sn.x, hy - 0.03, sn.z, 0.08, 0.07, 0.1, f, 0x2a2420);
    const tail = at(-0.36, Math.sin(this.time * 14) * 0.12 * d.wag);
    P.addBox(
      tail.x,
      y + h + 0.17,
      tail.z,
      0.05,
      0.05,
      0.28,
      f - Math.sin(this.time * 14) * 0.5 * d.wag,
      e.color,
      -0.5,
    );
    if (!lying)
      for (const [u, v] of [
        [0.2, 0.09],
        [0.2, -0.09],
        [-0.2, 0.09],
        [-0.2, -0.09],
      ] as const) {
        const l = at(u, v);
        P.addBox(l.x, y + 0.15, l.z, 0.07, 0.3, 0.07, f, e.color);
      }
  }

  private drawCow(e: { c: Cow; color: number }, y: number): void {
    const P = this.parts;
    const c = e.c;
    const f = c.heading;
    const sx = Math.sin(f);
    const cz = Math.cos(f);
    const at = (u: number, v: number) => ({ x: c.x + sx * u + cz * v, z: c.z + cz * u - sx * v });
    const body = 0.45 + 0.4 * c.rise;
    const b = at(0, 0);
    P.addBox(b.x, y + body + 0.3, b.z, 0.7, 0.62, 1.6, f, e.color);
    const patch = at(-0.2, 0);
    P.addBox(patch.x, y + body + 0.32, patch.z, 0.72, 0.5, 0.45, f, 0x5b4636);
    const hd = at(1.0, 0);
    const hy = y + body + 0.45 + (c.state === 'grazing' ? -0.4 : 0);
    P.addBox(hd.x, hy, hd.z, 0.34, 0.38, 0.5, f, e.color);
    for (const s of [-1, 1]) {
      const hn = at(0.95, 0.2 * s);
      P.addBox(hn.x, hy + 0.25, hn.z, 0.06, 0.06, 0.28, f, 0xefe6d0, 0);
    }
    const tail = at(-0.85, 0);
    P.addBox(tail.x, y + body, tail.z, 0.05, 0.5, 0.05, f, 0x5b4636);
    const legH = 0.1 + 0.55 * c.rise;
    if (legH > 0.2)
      for (const [u, v] of [
        [0.55, 0.22],
        [0.55, -0.22],
        [-0.55, 0.22],
        [-0.55, -0.22],
      ] as const) {
        const l = at(
          u + (c.state === 'walking' ? Math.sin(this.time * 4 + u * 3 + v) * 0.12 : 0),
          v,
        );
        P.addBox(l.x, y + legH / 2, l.z, 0.12, legH, 0.12, f, e.color);
      }
  }

  private drawBoats(focus: { x: number; z: number }, hour: number): void {
    const P = this.parts;
    BOATS.forEach((spec, i) => {
      if (!boatOut(hour, i)) return;
      const b = boatPose(this.time, spec);
      if (Math.hypot(b.x - focus.x, b.z - focus.z) > 230) return;
      const f = b.heading;
      const sx = Math.sin(f);
      const cz = Math.cos(f);
      const at = (u: number, v: number) => ({ x: b.x + sx * u + cz * v, z: b.z + cz * u - sx * v });
      const y = WATER_LEVEL + 0.12;
      const bob = Math.sin(this.time * 1.4 + i) * 0.04;
      const mid = at(0, 0);
      P.addBox(mid.x, y + 0.15 + bob, mid.z, 1.3, 0.4, 4.2, f, 0x5a3b22, b.roll);
      const bow = at(2.3, 0);
      P.addBox(bow.x, y + 0.35 + bob, bow.z, 0.8, 0.35, 0.8, f, 0x5a3b22, b.roll - 0.3);
      const st = at(-2.3, 0);
      P.addBox(st.x, y + 0.35 + bob, st.z, 0.8, 0.35, 0.8, f, 0x5a3b22, b.roll + 0.3);
      // Fisherman squatting at the stern with a rod that lifts for a cast.
      const fm = at(-1.0, 0);
      P.addBox(
        fm.x,
        y + 0.62 + bob,
        fm.z,
        0.34,
        0.4,
        0.26,
        f,
        [0xe8e2d0, 0x3a5f9e, 0xb5483a, 0x5a7d3a][i % 4]!,
      );
      P.addBall(fm.x, y + 0.98 + bob, fm.z, 0.12, 0xa86f48);
      const rod = at(0.2, 0.2);
      P.addBox(
        rod.x,
        y + 1.0 + bob + b.cast * 0.5,
        rod.z,
        0.025,
        0.03,
        2.2,
        f,
        0x6b4f2e,
        -0.5 - b.cast * 0.5,
      );
      // Net basket.
      const nb = at(1.0, -0.2);
      P.addBox(nb.x, y + 0.45 + bob, nb.z, 0.5, 0.2, 0.5, f, 0x8a7a4a);
    });
  }

  private drawGarlands(focus: { x: number; z: number }, hour: number): void {
    const P = this.parts;
    const rate = garlandRate(hour);
    for (const g of GHATS) {
      if (Math.abs(g.z - focus.z) > 260) continue;
      for (let k = 0; k < GARLANDS_PER_GHAT; k++) {
        const p = garlandPos(this.time, g, k, rate);
        if (!p.alive || Math.hypot(p.x - focus.x, p.z - focus.z) > 150) continue;
        const bob = Math.sin(this.time * 1.6 + k) * 0.015;
        const colors = [0xff9f1c, 0xf5b81a, 0xe8590c];
        for (let j = 0; j < 5; j++) {
          const a = (j / 5) * Math.PI * 2 + this.time * 0.15;
          P.addBall(
            p.x + Math.cos(a) * 0.3,
            WATER_LEVEL + 0.05 + bob,
            p.z + Math.sin(a) * 0.3,
            0.1,
            colors[(j + k) % 3]!,
          );
        }
      }
    }
  }

  private drawLines(focus: { x: number; z: number }, hour: number, rain: number): void {
    if (!laundryOut(hour, rain)) return;
    const P = this.parts;
    const sway = clothSway(hour, rain);
    for (const l of this.lines) {
      const mx = (l.ax + l.bx) / 2;
      const mz = (l.az + l.bz) / 2;
      if (Math.hypot(mx - focus.x, mz - focus.z) > 100) continue;
      const dx = l.bx - l.ax;
      const dz = l.bz - l.az;
      const len = Math.hypot(dx, dz);
      const ux = dx / len;
      const uz = dz / len;
      const f = Math.atan2(dx, dz);
      // The line, as a few straight pieces following the sag.
      const SEG = 4;
      for (let k = 0; k < SEG; k++) {
        const t0 = k / SEG;
        const t1 = (k + 1) / SEG;
        const y0 = l.y - lineSag(t0);
        const y1 = l.y - lineSag(t1);
        const sl = Math.hypot(len / SEG, y1 - y0);
        P.addBox(
          l.ax + ux * len * ((t0 + t1) / 2),
          (y0 + y1) / 2,
          l.az + uz * len * ((t0 + t1) / 2),
          0.03,
          0.03,
          sl,
          f,
          0x3a3a3a,
          Math.atan2(y0 - y1, len / SEG),
        );
      }
      // Cloths hang from it, swinging across the lane.
      const px = Math.cos(f);
      const pz = -Math.sin(f);
      for (const c of l.cloths) {
        const a = Math.sin(this.time * (1.2 + sway) + c.phase) * 0.22 * sway;
        const top = l.y - lineSag(c.t);
        P.addBox(
          l.ax + ux * len * c.t + px * -Math.sin(a) * (c.len / 2),
          top - (Math.cos(a) * c.len) / 2,
          l.az + uz * len * c.t + pz * -Math.sin(a) * (c.len / 2),
          c.wid,
          c.len,
          0.03,
          f + Math.PI / 2,
          c.color,
          a,
        );
      }
    }
  }

  // ---- water: sheets, ripples, litter, splashes -------------------------------------------

  private updateFloods(dt: number, focus: { x: number; z: number }): void {
    const rain = this.d.rain();
    const wet = this.d.wet();
    const hints = this.d.traffic.hints;
    const bump = this.d.bumper();
    let nSheet = 0;
    let nRipple = 0;
    const lit = litterAmount(rain, wet);
    const P = this.parts;
    this.floods.forEach((f, i) => {
      f.depth = waterDepth(rain, wet, f.spot);
      const frac = depthFrac(f.depth);
      if (f.depth < 0.02) return;
      const { spot, point } = f;
      const dist = Math.hypot(spot.x - focus.x, spot.z - focus.z);
      // Traffic wades through: a slow virtual leader keeps cars to a crawl across the water. It
      // advances through the flood and then starts again, so nobody waits for ever.
      if (dist < 200) {
        const v = trafficWadeSpeed(f.depth);
        const cycle = (spot.length + 6) / Math.max(0.5, v);
        const k = ((this.time + i * 3.1) % cycle) / cycle;
        f.hint.s = point.s - spot.length / 2 - 3 + k * (spot.length + 6);
        f.hint.v = v;
        hints.push(f.hint);
      }
      const y = point.y + 0.04 + f.depth * 0.25;
      this.s3.set(spot.half * 2 * (0.7 + 0.3 * frac), 1, spot.length * (0.7 + 0.3 * frac));
      this.q.setFromAxisAngle(this.v3.set(0, 1, 0), Math.atan2(spot.tx, spot.tz));
      this.v3.set(spot.x, y, spot.z);
      this.m4.compose(this.v3, this.q, this.s3);
      this.sheets.setMatrixAt(nSheet++, this.m4);
      if (dist < 90) {
        // Ripples: rings that grow and fade (to the water colour) over a second or two.
        for (let r = 0; r < 3; r++) {
          const u = (this.time * 0.6 + r / 3 + i * 0.37) % 1;
          const rr = 0.2 + u * 1.3;
          const ang =
            (r * 2.1 + i * 1.3 + Math.floor(this.time * 0.6 + r / 3 + i * 0.37) * 1.7) % 6.28;
          const off = (r - 1) * spot.length * 0.25;
          this.v3.set(
            spot.x + spot.tx * off + spot.tz * Math.sin(ang) * spot.half * 0.6,
            y + 0.01,
            spot.z + spot.tz * off - spot.tx * Math.sin(ang) * spot.half * 0.6,
          );
          this.s3.set(rr, 1, rr);
          this.m4.compose(this.v3, this.q.identity(), this.s3);
          this.ripples.setMatrixAt(nRipple, this.m4);
          this.ripples.setColorAt(
            nRipple,
            this.col.set(0x6a6a4c).lerp(new THREE.Color(0xdfe6e0), 1 - u),
          );
          nRipple++;
        }
        // Litter drifting on the water and a drain bubbling over, only in a downpour.
        if (lit > 0.05) {
          const n = Math.round(6 * lit);
          for (let k = 0; k < n; k++) {
            const t = (this.time * 0.15 + k * 0.173 + i * 0.31) % 1;
            const lx =
              spot.x +
              spot.tx * (t - 0.5) * spot.length +
              spot.tz * (((k * 37) % 7) / 7 - 0.5) * spot.half;
            const lz =
              spot.z +
              spot.tz * (t - 0.5) * spot.length -
              spot.tx * (((k * 37) % 7) / 7 - 0.5) * spot.half;
            const kind = k % 3;
            if (kind === 0) P.addBox(lx, y + 0.03, lz, 0.22, 0.03, 0.18, k, 0xe9e9e4, 0);
            else if (kind === 1) P.addBox(lx, y + 0.05, lz, 0.07, 0.07, 0.2, k * 2, 0x3c7a8c, 0);
            else P.addBall(lx, y + 0.04, lz, 0.07, 0xd9b44a);
          }
          const bx = spot.x + spot.tz * (spot.half + 0.2);
          const bz = spot.z - spot.tx * (spot.half + 0.2);
          for (let k = 0; k < 4; k++)
            P.addBall(
              bx + Math.sin(this.time * 3 + k) * 0.18,
              y + 0.05 + ((this.time * 0.8 + k * 0.25) % 1) * 0.18,
              bz + Math.cos(this.time * 2.6 + k * 2) * 0.18,
              0.06,
              0xcfd8d4,
            );
        }
      }
      // The player's vehicle: slowed and splashing while it is in the water.
      if (bump && inFlood(bump.x, bump.z, spot)) {
        const drag = wadeDrag(f.depth);
        if (bump.speed > 1) this.d.dragVehicle(drag, dt);
        if (bump.speed > 3 && this.splashCool <= 0) {
          this.splashCool = 0.08;
          if (this.splashes.length < 14)
            this.splashes.push({
              x: bump.x + (this.rng() - 0.5) * 2,
              z: bump.z + (this.rng() - 0.5) * 2,
              y,
              t: 0,
            });
        }
      }
    });
    this.sheets.count = nSheet;
    this.sheets.instanceMatrix.needsUpdate = true;
    this.sheets.visible = nSheet > 0;
    this.ripples.count = nRipple;
    this.ripples.instanceMatrix.needsUpdate = true;
    if (this.ripples.instanceColor) this.ripples.instanceColor.needsUpdate = true;
    this.ripples.visible = nRipple > 0;
    this.splashCool -= dt;
    // Splash sprites: little droplets thrown up and falling back.
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i]!;
      s.t += dt;
      if (s.t > 0.7) {
        this.splashes.splice(i, 1);
        continue;
      }
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + s.x;
        const r = s.t * 1.4;
        P.addBall(
          s.x + Math.cos(a) * r,
          s.y + 0.1 + 1.6 * s.t - 4 * s.t * s.t,
          s.z + Math.sin(a) * r,
          0.07,
          0xe3ece8,
        );
      }
    }
  }

  // ---- figures: river, markets, balconies, Maidan -----------------------------------------

  private drawRiverFolk(
    focus: { x: number; z: number },
    hour: number,
    rain: number,
    dt: number,
  ): void {
    GHATS.forEach((g, gi) => {
      const n = batherCount(hour, rain, gi);
      if (n <= 0 || Math.hypot(g.side * 38 - focus.x, g.z - focus.z) > 60) return;
      for (let i = 0; i < n; i++) {
        const slot = batherSlot(g, i);
        const a = batherAct(this.time, i + gi * 2);
        const pose: Pose = a.act === 'pray' ? 'pray' : a.act === 'dip' ? 'crouch' : 'bend';
        const dip = a.act === 'dip' ? Math.sin(a.u * Math.PI) * 0.35 : 0;
        const near = Math.hypot(slot.x - focus.x, slot.z - focus.z) < 30;
        this.figure(
          `bath:${gi}:${i}`,
          slot.x,
          WATER_LEVEL - 0.85 - dip,
          slot.z,
          slot.heading,
          pose,
          0,
          dt,
          near,
        );
      }
    });
  }

  private drawMarkets(
    focus: { x: number; z: number },
    hour: number,
    rain: number,
    dt: number,
  ): void {
    const P = this.parts;
    let shown = 0;
    for (const m of this.markets) {
      if (Math.hypot(m.x - focus.x, m.z - focus.z) > 70) continue;
      const act = marketActivity(hour, m, rain);
      if (act.stock <= 0.02) continue;
      const L = marketLayout(m, act);
      for (const p of L.props) {
        if (p.kind === 'marigold') {
          P.addBall(p.x, m.y + 0.28 * p.s, p.z, 0.5 * p.s, p.color);
          P.addBall(p.x + 0.25, m.y + 0.5 * p.s, p.z - 0.1, 0.3 * p.s, 0xf2c230);
        } else {
          P.addBox(p.x, m.y + 0.2, p.z, 0.8, 0.4, 0.5, m.heading, p.color);
          P.addBox(p.x, m.y + 0.43, p.z, 0.7, 0.08, 0.42, m.heading, 0xc9d3d8);
        }
      }
      L.figures.forEach((f, i) => {
        if (shown >= 12) return;
        shown++;
        const pose = marketPose(this.time, m.kind, f.role, i);
        const near = Math.hypot(f.x - focus.x, f.z - focus.z) < 30;
        this.figure(`mkt:${m.id}:${i}`, f.x, m.y, f.z, f.heading, pose, 0, dt, near);
      });
    }
  }

  private drawBalconies(
    focus: { x: number; z: number },
    hour: number,
    rain: number,
    dt: number,
  ): void {
    const P = this.parts;
    const foot = this.d.onFoot();
    const near = this.balconies
      .map((b, i) => ({ b, i, d: Math.hypot(b.x - focus.x, b.z - focus.z) }))
      .filter((e) => e.d < 40)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    for (const { b, i, d } of near) {
      // A little platform with a rail, so the person is not left floating.
      P.addBox(b.x, b.y - 0.05, b.z, 1.5, 0.1, 1.1, b.heading, 0x8a8578);
      P.addBox(
        b.x - Math.sin(b.heading) * 0.52,
        b.y + 0.45,
        b.z - Math.cos(b.heading) * 0.52,
        1.5,
        0.08,
        0.04,
        b.heading + (Math.PI / 2) * 0,
        0x3a3a3a,
      );
      const act = balconyAct(hour, rain, i, foot && d < 14);
      if (!act) continue;
      this.figure(`bal:${i}`, b.x, b.y, b.z, b.heading, balconyPose(act), 0, dt, d < 28);
      if (act === 'water') {
        const px = b.x + Math.sin(b.heading) * 0.9;
        const pz = b.z + Math.cos(b.heading) * 0.9;
        P.addBox(px, b.y + 0.15, pz, 0.25, 0.25, 0.25, b.heading, 0xb5483a);
        P.addBall(px, b.y + 0.4, pz, 0.2, 0x3f7a3a);
      }
    }
  }

  private drawMaidan(
    focus: { x: number; z: number },
    hour: number,
    rain: number,
    dt: number,
  ): void {
    if (Math.hypot(focus.x - MAIDAN.x, focus.z - MAIDAN.z) > 130) return;
    const plan = maidanPlan(hour, rain);
    const P = this.parts;
    for (let i = 0; i < plan.yoga; i++) {
      const s = yogaSlot(MAIDAN.yogaX, MAIDAN.yogaZ, i, plan.yoga);
      const y = this.groundY(s.x, s.z);
      P.addBox(
        s.x,
        y + 0.02,
        s.z,
        0.8,
        0.03,
        1.8,
        s.heading,
        [0x2f8f9d, 0xc4162a, 0x6a4c93, 0x3a8a4a][i % 4]!,
      );
      const yp = yogaPose(this.time, i);
      const near = Math.hypot(s.x - focus.x, s.z - focus.z) < 30;
      this.figure(`yoga:${i}`, s.x, y, s.z, s.heading, yp.pose, 0, dt, near);
    }
    const per = 4 * (MAIDAN.hx + MAIDAN.hz);
    for (let k = 0; k < plan.joggers + plan.walkers; k++) {
      const jog = k < plan.joggers;
      const s = loopDistance(this.time, k, jog, per);
      const p = rectLoop(MAIDAN.x, MAIDAN.z, MAIDAN.hx, MAIDAN.hz, s);
      const near = Math.hypot(p.x - focus.x, p.z - focus.z) < 30;
      this.figure(
        `run:${k}`,
        p.x,
        this.groundY(p.x, p.z),
        p.z,
        p.heading,
        null,
        jog ? JOG_SPEED * 1.2 : WALK_SPEED,
        dt,
        near,
      );
    }
  }

  private groundY(x: number, z: number): number {
    let best = 0;
    let bd = Infinity;
    for (const p of this.pts) {
      const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (dd < bd) {
        bd = dd;
        best = p.y;
      }
    }
    return bd < 60 * 60 ? best : 0;
  }

  // ---- animals ------------------------------------------------------------------------------

  private updateAnimals(
    dt: number,
    focus: { x: number; z: number },
    hour: number,
    rain: number,
  ): void {
    const bump = this.d.bumper();
    const speed = bump ? bump.speed : this.d.walkSpeed();
    const near = this.dogs
      .map((e) => ({ e, dist: Math.hypot(e.d.x - focus.x, e.d.z - focus.z) }))
      .filter((o) => o.dist < FOCUS_RANGE)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6);
    for (const { e, dist } of near) {
      stepDog(e.d, dt, { hour, dist, speed, px: focus.x, pz: focus.z, rng: this.rng });
      this.drawDog(e, this.groundY(e.d.x, e.d.z));
    }
    const out = cowsOut(hour, rain);
    for (const e of this.cows) {
      const dist = Math.hypot(e.c.x - focus.x, e.c.z - focus.z);
      if (dist > 180) continue;
      const car = this.d.traffic.nearest(e.c.x, e.c.z);
      let threat = car && car.v > 3 ? Math.hypot(car.x - e.c.x, car.z - e.c.z) : Infinity;
      if (bump && bump.speed > 3)
        threat = Math.min(threat, Math.hypot(bump.x - e.c.x, bump.z - e.c.z));
      // In a downpour or at night the cow rests off the lane (kerb) and does not block it.
      if (!out && e.c.state === 'lying') e.c.timer = Math.min(e.c.timer, 0);
      stepCow(e.c, dt, { threat, rng: this.rng });
      const hv = out ? cowHintSpeed(e.c) : 0;
      if (hv > 0) {
        this.d.traffic.hints.push({ route: e.point.route, s: e.point.s, v: hv, length: 3.4 });
      }
      if (dist < FOCUS_RANGE + 40) this.drawCow(e, e.point.y);
    }
  }

  // ---- frame --------------------------------------------------------------------------------

  /** Counts for tests and the F3 overlay. */
  get stats(): { figures: number; floods: number; maxDepth: number } {
    return {
      figures: this.used.size,
      floods: this.floods.filter((f) => f.depth > 0.02).length,
      maxDepth: Math.max(0, ...this.floods.map((f) => f.depth)),
    };
  }

  /** Spots where the six streets hold water (for tests and teleports). */
  get floodSpots(): readonly FloodSpot[] {
    return this.floods.map((f) => f.spot);
  }

  get marketSpots(): readonly MarketSpot[] {
    return this.markets;
  }

  update(dt: number): void {
    this.time += dt;
    const focus = this.d.focus();
    const hour = this.d.hour();
    const rain = this.d.rain();
    this.used = new Set();
    this.parts.begin();
    this.drawBoats(focus, hour);
    this.drawGarlands(focus, hour);
    this.drawRiverFolk(focus, hour, rain, dt);
    this.drawMarkets(focus, hour, rain, dt);
    this.drawLines(focus, hour, rain);
    this.drawBalconies(focus, hour, rain, dt);
    this.drawMaidan(focus, hour, rain, dt);
    this.updateAnimals(dt, focus, hour, rain);
    this.updateFloods(dt, focus);
    this.parts.end();
    for (const [k, m] of this.figures) if (!this.used.has(k)) m.root.visible = false;
  }
}
