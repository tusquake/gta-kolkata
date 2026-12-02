import * as THREE from 'three';
import { CharacterModel } from '../characters/characterModel';

const mat = (color: number, rough = 0.9) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough });
const box = (m: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
};

/** Point on a circle around (cx, cz): used by circling crows and swaying kites. */
export function orbitPoint(
  cx: number,
  cz: number,
  radius: number,
  angle: number,
): { x: number; z: number } {
  return { x: cx + Math.cos(angle) * radius, z: cz + Math.sin(angle) * radius };
}

/** True during the evening when conch shells and ulu are heard in residential lanes (18:00-18:20). */
export function isConchTime(hour: number): boolean {
  return hour >= 18 && hour < 18.33;
}

export interface AmbientContext {
  hour: number;
  rain: number;
  /** Kites fill the sky (Vishwakarma Puja, Shorot afternoons). */
  kites: boolean;
}

interface Crow {
  g: THREE.Group;
  wings: THREE.Mesh[];
  cx: number;
  cz: number;
  r: number;
  h: number;
  a: number;
  speed: number;
}
interface Pigeon {
  g: THREE.Group;
  x: number;
  z: number;
  tx: number;
  tz: number;
  fly: number;
}
interface Wanderer {
  g: THREE.Group;
  home: { x: number; z: number };
  tx: number;
  tz: number;
  wait: number;
  speed: number;
}

/**
 * Everyday Kolkata life: crows circling, pigeons on the Maidan, street dogs, cows, kites, tea-stall
 * adda crowds and a Maidan football game. All cheap procedural figures, no physics.
 */
export class AmbientLife {
  readonly group = new THREE.Group();
  private readonly crows: Crow[] = [];
  private readonly pigeons: Pigeon[] = [];
  private readonly dogs: { g: THREE.Group; tail: THREE.Mesh }[] = [];
  private readonly cows: Wanderer[] = [];
  private readonly kites: { m: THREE.Mesh; cx: number; cz: number; h: number; p: number }[] = [];
  private readonly shoppers: CharacterModel[] = [];
  private readonly stallList: { x: number; z: number; type: number }[];
  private shopperTimer = 0;
  private readonly players: { m: CharacterModel; x: number; z: number; p: number }[] = [];
  private readonly ball: THREE.Mesh;
  private t = 0;

  constructor(stalls: { x: number; z: number; type: number }[], rng: () => number = Math.random) {
    this.group.name = 'ambient-life';
    const black = mat(0x151515);
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      g.add(box(black, 0.34, 0.12, 0.14));
      const wings = [box(black, 0.42, 0.02, 0.2, -0.28), box(black, 0.42, 0.02, 0.2, 0.28)];
      wings.forEach((w) => g.add(w));
      g.add(box(black, 0.1, 0.09, 0.1, 0.2, 0.04, 0));
      this.group.add(g);
      this.crows.push({
        g,
        wings,
        cx: 0,
        cz: 0,
        r: 6 + rng() * 8,
        h: 18 + rng() * 12,
        a: rng() * 6,
        speed: 0.5 + rng() * 0.5,
      });
    }

    const grey = mat(0x8a8f98);
    for (let i = 0; i < 20; i++) {
      const g = new THREE.Group();
      g.add(box(grey, 0.22, 0.14, 0.12));
      g.add(box(mat(0x5d6470), 0.08, 0.08, 0.08, 0.13, 0.07, 0));
      g.add(box(grey, 0.3, 0.02, 0.1, 0, 0.09, 0));
      const x = 165 + rng() * 90;
      const z = 55 + rng() * 90;
      g.position.set(x, 0.1, z);
      this.group.add(g);
      this.pigeons.push({ g, x, z, tx: x, tz: z, fly: 0 });
    }

    // Street dogs near some stalls.
    const fur = [0xb98a55, 0x6b5a45, 0xd8c8a8, 0x3b3128];
    for (let i = 0; i < Math.min(6, stalls.length); i++) {
      const s = stalls[Math.floor(rng() * stalls.length)]!;
      const c = mat(fur[i % fur.length]!);
      const g = new THREE.Group();
      g.add(box(c, 0.55, 0.28, 0.24, 0, 0.36, 0));
      g.add(box(c, 0.2, 0.2, 0.2, 0.34, 0.46, 0));
      for (const [lx, lz] of [
        [-0.2, -0.08],
        [-0.2, 0.08],
        [0.2, -0.08],
        [0.2, 0.08],
      ] as const)
        g.add(box(c, 0.07, 0.24, 0.07, lx, 0.12, lz));
      const tail = box(c, 0.22, 0.05, 0.05, -0.38, 0.44, 0);
      g.add(tail);
      g.position.set(s.x + 1.5 + rng() * 2, 0, s.z + 1.5 + rng() * 2);
      g.rotation.y = rng() * 6.28;
      this.group.add(g);
      this.dogs.push({ g, tail });
    }

    // Cows on the Maidan.
    for (const [x, z] of [
      [205, 70],
      [245, 140],
    ] as const) {
      const g = new THREE.Group();
      const hide = mat(0xf0ece4);
      g.add(box(hide, 1.7, 0.8, 0.65, 0, 1.0, 0));
      g.add(box(mat(0x8a6a4a), 0.5, 0.45, 0.4, 1.05, 1.2, 0));
      g.add(box(mat(0xd8d0c0), 0.3, 0.12, 0.12, 1.1, 1.5, 0));
      for (const [lx, lz] of [
        [-0.6, -0.22],
        [-0.6, 0.22],
        [0.6, -0.22],
        [0.6, 0.22],
      ] as const)
        g.add(box(hide, 0.14, 0.65, 0.14, lx, 0.33, lz));
      g.position.set(x, 0, z);
      this.group.add(g);
      this.cows.push({ g, home: { x, z }, tx: x, tz: z, wait: rng() * 5, speed: 0.5 });
    }

    // Kites (diamonds with a tail), drifting over the roofs.
    const kiteColors = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047, 0xff7043, 0xab47bc];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 1.5),
        new THREE.MeshBasicMaterial({
          color: kiteColors[i % kiteColors.length]!,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      m.rotation.z = Math.PI / 4;
      m.visible = false;
      this.group.add(m);
      this.kites.push({
        m,
        cx: (rng() - 0.5) * 160,
        cz: (rng() - 0.5) * 160,
        h: 34 + rng() * 22,
        p: rng() * 6,
      });
    }

    // Shoppers and adda groups: a pool of people re-seated every moment at the stalls nearest to you
    // (3 around each tea stall, 2 around the others), so every market feels busy wherever you walk.
    this.stallList = stalls;
    for (let i = 0; i < 44; i++) {
      const p = CharacterModel.random(rng);
      p.root.visible = false;
      this.group.add(p.root);
      this.shoppers.push(p);
    }

    // A friendly football game on the Maidan: generic red and blue shirts, no club marks.
    for (let i = 0; i < 8; i++) {
      const m = new CharacterModel(i < 4 ? 0xd32f2f : 0x1976d2, 0xb87c52, 0x1b1b1b);
      m.root.scale.setScalar(0.9);
      m.root.visible = false;
      this.group.add(m.root);
      this.players.push({ m, x: 195 + (i % 4) * 6, z: 120 + (i < 4 ? 0 : 8), p: rng() * 6 });
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0xf5f5f5));
    this.ball.visible = false;
    this.group.add(this.ball);
  }

  /** Gathers the pool around the nearest stalls (chai stalls get bigger groups). */
  private seatShoppers(focus: { x: number; z: number }): void {
    const near = this.stallList
      .map((s) => ({ s, d: Math.hypot(s.x - focus.x, s.z - focus.z) }))
      .filter((e) => e.d < 80)
      .sort((p, q) => p.d - q.d);
    let i = 0;
    for (const { s } of near) {
      const n = s.type === 0 ? 3 : 2;
      for (let k = 0; k < n && i < this.shoppers.length; k++, i++) {
        const p = this.shoppers[i]!;
        const a = (k / n) * Math.PI * 2 + (s.x + s.z);
        p.root.position.set(s.x + Math.cos(a) * 1.7, 0.1, s.z + Math.sin(a) * 1.7);
        p.root.rotation.y = Math.atan2(s.x - p.root.position.x, s.z - p.root.position.z);
        p.root.visible = true;
      }
      if (i >= this.shoppers.length) break;
    }
    for (; i < this.shoppers.length; i++) this.shoppers[i]!.root.visible = false;
  }

  update(dt: number, focus: { x: number; z: number }, ctx: AmbientContext): void {
    this.t += dt;
    const t = this.t;
    const dusk = ctx.hour > 16 && ctx.hour < 19.5;

    for (const c of this.crows) {
      if (Math.hypot(c.cx - focus.x, c.cz - focus.z) > 110) {
        c.cx = focus.x + (Math.random() - 0.5) * 120;
        c.cz = focus.z + (Math.random() - 0.5) * 120;
      }
      c.a += dt * c.speed * (dusk ? 1.4 : 1);
      const p = orbitPoint(c.cx, c.cz, c.r, c.a);
      c.g.position.set(p.x, c.h + Math.sin(t * 0.8 + c.a) * 1.5, p.z);
      c.g.rotation.y = -c.a;
      const flap = Math.sin(t * 14 + c.a * 3) * 0.6;
      c.wings[0]!.rotation.z = flap;
      c.wings[1]!.rotation.z = -flap;
      c.g.visible = !ctx.rain || ctx.rain < 0.6; // crows shelter in heavy rain
    }

    for (const p of this.pigeons) {
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d < 5 && p.fly <= 0) p.fly = 3;
      if (p.fly > 0) {
        p.fly -= dt;
        p.g.position.y = Math.min(6, p.g.position.y + dt * 4);
        p.g.position.x += (p.x - focus.x) * dt * 0.5;
        p.g.position.z += (p.z - focus.z) * dt * 0.5;
        if (p.fly <= 0) {
          p.x = p.g.position.x;
          p.z = p.g.position.z;
        }
      } else {
        p.g.position.y = Math.max(0.1, p.g.position.y - dt * 4);
        if (Math.hypot(p.tx - p.x, p.tz - p.z) < 0.2) {
          p.tx = 165 + Math.random() * 90;
          p.tz = 55 + Math.random() * 90;
          if (Math.random() < 0.7) {
            p.tx = p.x + (Math.random() - 0.5) * 2;
            p.tz = p.z + (Math.random() - 0.5) * 2;
          }
        }
        p.x += Math.sign(p.tx - p.x) * Math.min(Math.abs(p.tx - p.x), dt * 0.5);
        p.z += Math.sign(p.tz - p.z) * Math.min(Math.abs(p.tz - p.z), dt * 0.5);
        p.g.position.x = p.x;
        p.g.position.z = p.z;
        p.g.rotation.y = Math.atan2(p.tx - p.x, p.tz - p.z);
      }
    }

    this.dogs.forEach((d, i) => (d.tail.rotation.y = Math.sin(t * 8 + i) * 0.5));

    for (const c of this.cows) {
      c.wait -= dt;
      const dx = c.tx - c.g.position.x;
      const dz = c.tz - c.g.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.3) {
        if (c.wait <= 0) {
          c.tx = c.home.x + (Math.random() - 0.5) * 24;
          c.tz = c.home.z + (Math.random() - 0.5) * 24;
          c.wait = 6 + Math.random() * 8;
        }
      } else {
        c.g.position.x += (dx / dist) * c.speed * dt;
        c.g.position.z += (dz / dist) * c.speed * dt;
        c.g.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
      }
    }

    for (const k of this.kites) {
      k.m.visible = ctx.kites && ctx.hour > 9 && ctx.hour < 18;
      if (!k.m.visible) continue;
      k.m.position.set(
        focus.x + k.cx + Math.sin(t * 0.3 + k.p) * 8,
        k.h + Math.sin(t * 0.7 + k.p) * 2,
        focus.z + k.cz + Math.cos(t * 0.25 + k.p) * 8,
      );
      k.m.rotation.y = Math.sin(t * 0.5 + k.p) * 0.6;
    }

    this.shopperTimer -= dt;
    if (this.shopperTimer <= 0) {
      this.shopperTimer = 1.2;
      this.seatShoppers(focus);
    }
    for (const p of this.shoppers) {
      if (!p.root.visible) continue;
      p.setDetail(Math.hypot(p.root.position.x - focus.x, p.root.position.z - focus.z) < 32);
      p.animate(dt, 0, false);
    }

    const nearGame =
      Math.hypot(210 - focus.x, 124 - focus.z) < 110 && ctx.hour > 7 && ctx.hour < 19;
    for (const pl of this.players) {
      pl.m.root.visible = nearGame;
      if (!nearGame) continue;
      pl.p += dt * 0.9;
      const x = pl.x + Math.sin(pl.p + pl.x) * 5;
      const z = pl.z + Math.cos(pl.p * 0.8 + pl.z) * 4;
      pl.m.root.position.set(x, 0, z);
      pl.m.root.rotation.y = Math.atan2(Math.cos(pl.p + pl.x), -Math.sin(pl.p * 0.8 + pl.z));
      pl.m.animate(dt, 2.5, false);
    }
    this.ball.visible = nearGame;
    if (nearGame) {
      const a = this.players[Math.floor(t / 1.5) % this.players.length]!.m.root.position;
      const b = this.players[(Math.floor(t / 1.5) + 3) % this.players.length]!.m.root.position;
      const f = (t % 1.5) / 1.5;
      this.ball.position.set(
        a.x + (b.x - a.x) * f,
        0.16 + Math.sin(f * Math.PI) * 0.8,
        a.z + (b.z - a.z) * f,
      );
    }
  }
}
