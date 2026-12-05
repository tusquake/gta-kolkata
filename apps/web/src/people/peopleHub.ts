/**
 * PeopleHub: the people-and-AI systems in one place, like combat/combatHub.ts. game.ts builds it,
 * calls `update(dt)` once per frame and a few small hooks:
 *   talk()         X on a pedestrian: accept an offered errand, else they gossip about your deeds
 *   prompt()       the on-screen hint for that
 *   chatContext()  a gossip dialogue context to use instead of a plain greeting (or null)
 *   blips(list)    the errand waypoint on the minimap
 *   onArrest()     you were busted (gossip, and a running errand is dropped)
 * Systems: P01 routines (pedestrians.ts uses routines.ts), P02 queues, P05 cyclists / handcarts /
 * rickshaws, P06 kids playing, P07 errands, P08 gossip. The people figures are drawn with three
 * shared instanced meshes (partsBatch.ts); queue figures reuse CharacterModel and only exist
 * while a queue is near.
 */
import * as THREE from 'three';
import { CharacterModel } from '../characters/characterModel';
import type { Pedestrian, Pedestrians } from '../npc/pedestrians';
import type { Route } from '../npc/route';
import type { RoadHint } from '../npc/traffic';
import type { Blip } from '../ui/minimap';
import { ErrandState, generateErrand, type Place, type Stall } from './errands';
import { DeedWatcher, GossipLog, type DeedCounters, type DeedType } from './gossip';
import { KidGame, toWorld, type KidSpot, type Vehicle } from './kids';
import { PartsBatch } from './partsBatch';
import { QueueLine, queueHeading, queueLength, type QueueKind } from './queues';
import {
  ROAD_USER_SPECS,
  isAvenue,
  kerbOffset,
  makeRoadUser,
  pickKind,
  stepRoadUser,
  type RoadUser,
} from './roadUsers';
import type { Hotspot } from './routines';

export interface PeopleDeps {
  routes: Route[];
  pedestrians: Pedestrians;
  /** Traffic: `hints` is filled with slow users; `nearest` finds the closest car. */
  traffic: {
    hints: RoadHint[];
    nearest(x: number, z: number): { x: number; z: number; v: number } | null;
  };
  stalls: Stall[];
  stations: { x: number; z: number }[];
  /** Tram stops (x) along the line at z. */
  tramStops: readonly number[];
  tramZ: number;
  places: Place[];
  focus(): { x: number; z: number };
  onFoot(): boolean;
  bumper(): Vehicle | null;
  hour(): number;
  rain(): number;
  /** Place of worship calm (no bells, slow, no errand offers). */
  calm(): boolean;
  wanted(): number;
  counters(): DeedCounters;
  addMoney(n: number): void;
  onHelp(): void;
  notify(bn: string, en: string, kind: 'good' | 'bad' | 'info'): void;
  chime(good: boolean): void;
  bell(distance: number): void;
  say(ctx: string, anchor?: { id: string; position: () => THREE.Vector3 | null }): boolean;
  rng?: () => number;
}

interface QueueSite {
  kind: QueueKind;
  x: number;
  z: number;
  dir: { x: number; z: number };
  origin: { x: number; z: number };
}
interface ActiveQueue {
  site: QueueSite;
  line: QueueLine;
  slot: number;
}
interface RoadUserEntry {
  u: RoadUser;
  route: Route;
  hint: RoadHint;
  color: number;
  cargo: number;
  phase: number;
  active: boolean;
}

const QUEUE_SLOTS = 3;
const QUEUE_RANGE = 60;
const USER_COUNT = 8;
const KID_GAMES_ACTIVE = 2;
const KID_RANGE = 85;
const SHIRTS = [0x2f8f9d, 0xd9a441, 0xb5483a, 0x5a7d3a, 0xe8e2d0, 0x6a4c93, 0x3a5f9e, 0xcf6a87];
const CARGO = [0xb08a4a, 0x8a5a3a, 0x4a7a9a, 0xc4162a, 0xd9c27a];

export class PeopleHub {
  readonly group = new THREE.Group();
  readonly gossip = new GossipLog();
  readonly errands = new ErrandState();
  private readonly parts = new PartsBatch();
  private readonly rng: () => number;
  private readonly watcher = new DeedWatcher();
  private time = 0;
  private slowTimer = 0;

  // P02
  private readonly sites: QueueSite[] = [];
  private active: ActiveQueue[] = [];
  private readonly queueModels: (CharacterModel | null)[][] = [];

  // P05
  private readonly users: RoadUserEntry[] = [];

  // P06
  private readonly spots: KidSpot[] = [];
  private readonly spotRoads: { route: Route; s: number }[] = [];
  private kidTimer = 0;
  private readonly games = new Map<number, KidGame>();
  private activeGames: number[] = [];

  // P07
  private offerPed: Pedestrian | null = null;
  private offerTimer = 3;
  private reminded = false;
  private readonly beam: THREE.Mesh;

  constructor(private readonly d: PeopleDeps) {
    this.rng = d.rng ?? Math.random;
    this.group.name = 'people';
    this.group.add(this.parts.group);
    for (let i = 0; i < QUEUE_SLOTS; i++) this.queueModels.push([]);

    // P01: hotspots from stalls and Metro entrances.
    const hotspots: Hotspot[] = [];
    for (const s of d.stations) hotspots.push({ x: s.x, z: s.z, kinds: ['station', 'office'] });
    for (const s of d.stalls)
      hotspots.push({
        x: s.x,
        z: s.z,
        kinds:
          s.type === 0 ? ['tea', 'adda'] : s.type === 1 || s.type === 2 ? ['sweet'] : ['market'],
      });
    d.pedestrians.setHotspots(hotspots);

    this.buildQueueSites();
    this.buildKidSpots();
    for (let i = 0; i < USER_COUNT; i++) this.addRoadUser();

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd34d,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 40, 12, 1, true), beamMat);
    this.beam.visible = false;
    this.group.add(this.beam);
  }

  // ---- P02 queue sites -------------------------------------------------------------------------

  /** Direction of the pavement (route tangent) nearest to a point, or null when no road is near. */
  private tangentNear(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bd = 25 * 25;
    for (const r of this.d.routes) {
      if (!r.closed) continue;
      for (let s = 0; s < r.length; s += 4) {
        const c = r.at(s);
        const dd = (c.x - x) ** 2 + (c.z - z) ** 2;
        if (dd < bd) {
          bd = dd;
          best = { x: c.tx, z: c.tz };
        }
      }
    }
    return best;
  }

  private buildQueueSites(): void {
    const add = (kind: QueueKind, x: number, z: number, gap: number) => {
      const t = this.tangentNear(x, z);
      if (!t) return;
      this.sites.push({
        kind,
        x,
        z,
        dir: t,
        origin: { x: x + t.x * gap, z: z + t.z * gap },
      });
    };
    for (const s of this.d.stations) add('metro', s.x, s.z, 3);
    for (const s of this.d.stalls) if (s.type === 1) add('sweet', s.x, s.z, 2.4);
    for (const s of this.d.stalls) if (s.type === 2) add('phuchka', s.x, s.z, 2.4);
    for (const x of this.d.tramStops)
      this.sites.push({
        kind: 'tram',
        x,
        z: this.d.tramZ,
        dir: { x: -1, z: 0 },
        origin: { x: x + 2.5, z: this.d.tramZ + 7.6 },
      });
  }

  private updateQueues(dt: number, focus: { x: number; z: number }): void {
    this.slowTimer -= dt;
    if (this.slowTimer <= 0) {
      this.slowTimer = 1;
      const near = this.sites
        .map((s) => ({ s, d: Math.hypot(s.origin.x - focus.x, s.origin.z - focus.z) }))
        .filter((e) => e.d < QUEUE_RANGE)
        .sort((a, b) => a.d - b.d)
        .slice(0, QUEUE_SLOTS);
      const keep: ActiveQueue[] = [];
      const used = new Set<number>();
      for (const e of near) {
        const have = this.active.find((a) => a.site === e.s);
        if (have) {
          keep.push(have);
          used.add(have.slot);
        }
      }
      for (const e of near) {
        if (keep.some((a) => a.site === e.s)) continue;
        let slot = 0;
        while (used.has(slot)) slot++;
        used.add(slot);
        const line = new QueueLine(e.s.origin, e.s.dir, { rng: this.rng });
        line.seed(queueLength(this.d.hour(), e.s.kind, this.rng()));
        keep.push({ site: e.s, line, slot });
      }
      this.active = keep;
      for (const a of this.active) a.line.setTarget(queueLength(this.d.hour(), a.site.kind, 0.5));
      // Release the figures of queues that went away.
      for (let i = 0; i < QUEUE_SLOTS; i++)
        if (!used.has(i)) for (const m of this.queueModels[i]!) if (m) m.root.visible = false;
    }
    for (const a of this.active) {
      a.line.update(dt);
      const models = this.queueModels[a.slot]!;
      const heading = queueHeading(a.site.dir);
      a.line.members.forEach((m, i) => {
        let model = models[i] ?? null;
        if (!m.active) {
          if (model) model.root.visible = false;
          return;
        }
        if (!model) {
          model = CharacterModel.random(this.rng);
          this.group.add(model.root);
          models[i] = model;
        }
        model.root.visible = true;
        model.root.position.set(m.x, 0.1, m.z);
        // Walk facing the way they move; stand facing the head of the line.
        if (m.moving) {
          const tx = m.slot >= 0 ? a.line.slotPos(m.slot) : a.site.origin;
          model.root.rotation.y = Math.atan2(tx.x - m.x, tx.z - m.z);
        } else model.root.rotation.y = heading;
        model.setDetail(Math.hypot(m.x - focus.x, m.z - focus.z) < 32);
        model.animate(dt, m.moving ? 1.3 : 0, false);
      });
    }
  }

  // ---- P05 road users --------------------------------------------------------------------------

  private findAvenueSpot(focus: { x: number; z: number }): { route: Route; s: number } | null {
    const routes = this.d.routes.filter((r) => r.closed);
    if (!routes.length) return null;
    for (let t = 0; t < 90; t++) {
      const r = routes[Math.floor(this.rng() * routes.length)]!;
      const s = this.rng() * r.length;
      const c = r.at(s);
      const dist = Math.hypot(c.x - focus.x, c.z - focus.z);
      if (isAvenue(c.half) && dist > 30 && dist < 150) return { route: r, s };
    }
    return null;
  }

  private addRoadUser(): void {
    const route = this.d.routes.find((r) => r.closed);
    if (!route) return;
    const kind = pickKind(this.rng());
    const u = makeRoadUser(kind, 0, this.rng);
    const hint: RoadHint = { route, s: 0, v: u.cruise, length: ROAD_USER_SPECS[kind].length };
    this.users.push({
      u,
      route,
      hint,
      color: SHIRTS[Math.floor(this.rng() * SHIRTS.length)]!,
      cargo: CARGO[Math.floor(this.rng() * CARGO.length)]!,
      phase: this.rng() * 6,
      active: false,
    });
  }

  private updateRoadUsers(dt: number, focus: { x: number; z: number }): void {
    const hour = this.d.hour();
    // Fewer on the road late at night.
    const limit = hour >= 23 || hour < 5 ? 2 : hour >= 21 ? 5 : this.users.length;
    const calm = this.d.calm();
    const bump = this.d.bumper();
    const hints = this.d.traffic.hints;
    hints.length = 0;
    this.users.forEach((e, i) => {
      if (i >= limit) {
        e.active = false;
        return;
      }
      let c = e.active ? e.route.at(e.u.s) : null;
      if (!c || Math.hypot(c.x - focus.x, c.z - focus.z) > 180) {
        const spot = this.findAvenueSpot(focus);
        if (!spot) {
          e.active = false;
          return;
        }
        e.route = spot.route;
        e.hint.route = spot.route;
        e.u.s = spot.s;
        e.active = true;
        c = spot.route.at(spot.s);
      }
      const dist = Math.hypot(c.x - focus.x, c.z - focus.z);
      // The nearest vehicle behind (the player's, if close): gap along the road and its speed.
      let behind: { gap: number; speed: number } | null = null;
      if (bump && bump.speed > 1) {
        const along = (c.x - bump.x) * c.tx + (c.z - bump.z) * c.tz;
        const side = Math.abs((bump.x - c.x) * c.nx + (bump.z - c.z) * c.nz);
        if (along > 0 && along < 25 && side < 6) behind = { gap: along, speed: bump.speed };
      }
      const ring = stepRoadUser(e.u, dt, { calm, behind, audible: dist < 45 }, this.rng);
      if (ring) this.d.bell(dist);
      e.hint.s = e.u.s;
      e.hint.v = e.u.v;
      hints.push(e.hint);
      e.phase += dt * e.u.v * 2.2;
    });
  }

  private drawRoadUsers(): void {
    const P = this.parts;
    for (const e of this.users) {
      if (!e.active) continue;
      const c = e.route.at(e.u.s);
      const lat = kerbOffset(c.half) + e.u.swerve * 0.9;
      const ry = c.heading;
      // Local (v lateral-left, u forward, h up) to world.
      const X = (u: number, v: number) => c.x + c.nx * (lat + v) + c.tx * u;
      const Z = (u: number, v: number) => c.z + c.nz * (lat + v) + c.tz * u;
      const y0 = c.y;
      const sw = Math.sin(e.phase);
      const skin = 0xb87c52;
      const legs = (u: number, h: number, swing: number) => {
        P.addBox(
          X(u, -0.12),
          y0 + h,
          Z(u + swing * 0.2, -0.12),
          0.11,
          0.55,
          0.11,
          ry,
          0x2b2b33,
          sw * swing,
        );
        P.addBox(
          X(u, 0.12),
          y0 + h,
          Z(u - swing * 0.2, 0.12),
          0.11,
          0.55,
          0.11,
          ry,
          0x2b2b33,
          -sw * swing,
        );
      };
      if (e.u.kind === 'cyclist') {
        P.addTyre(X(0.55, 0), y0 + 0.34, Z(0.55, 0), 0.34, ry);
        P.addTyre(X(-0.55, 0), y0 + 0.34, Z(-0.55, 0), 0.34, ry);
        P.addBox(X(0, 0), y0 + 0.62, Z(0, 0), 0.05, 0.06, 1.05, ry, 0x333a44);
        legs(0.02, 0.62, 0.6);
        P.addBox(X(-0.05, 0), y0 + 1.1, Z(-0.05, 0), 0.34, 0.52, 0.22, ry, e.color, 0.35);
        P.addBall(X(0.12, 0), y0 + 1.5, Z(0.12, 0), 0.13, skin);
      } else if (e.u.kind === 'handcart') {
        P.addBox(X(0, 0), y0 + 0.7, Z(0, 0), 1.1, 0.12, 2.1, ry, 0x6b4f2e);
        P.addBox(X(0, 0), y0 + 1.05, Z(-0.4, 0), 0.8, 0.55, 0.8, ry, e.cargo);
        P.addBox(
          X(0, 0),
          y0 + 0.95,
          Z(0.55, 0),
          0.7,
          0.35,
          0.6,
          ry,
          CARGO[(CARGO.indexOf(e.cargo) + 1) % CARGO.length]!,
        );
        P.addTyre(X(0, -0.66), y0 + 0.45, Z(0, -0.66), 0.45, ry);
        P.addTyre(X(0, 0.66), y0 + 0.45, Z(0, 0.66), 0.45, ry);
        P.addBox(X(1.55, -0.4), y0 + 0.75, Z(1.55, -0.4), 0.05, 0.05, 1.3, ry, 0x4a3a28);
        P.addBox(X(1.55, 0.4), y0 + 0.75, Z(1.55, 0.4), 0.05, 0.05, 1.3, ry, 0x4a3a28);
        legs(2.2, 0.35, 0.9);
        P.addBox(X(2.25, 0), y0 + 1.05, Z(2.25, 0), 0.36, 0.55, 0.24, ry, e.color, 0.4);
        P.addBall(X(2.4, 0), y0 + 1.5, Z(2.4, 0), 0.13, skin);
      } else {
        P.addBox(X(0, 0), y0 + 0.85, Z(0, 0), 0.9, 0.5, 0.9, ry, 0xe0b23a);
        P.addBox(X(0.05, 0), y0 + 1.7, Z(0.05, 0), 1.0, 0.06, 1.1, ry, 0x1d2a5a);
        P.addBox(X(-0.45, 0), y0 + 1.35, Z(-0.45, 0), 0.9, 0.8, 0.06, ry, 0x1d2a5a);
        P.addTyre(X(0, -0.68), y0 + 0.52, Z(0, -0.68), 0.52, ry);
        P.addTyre(X(0, 0.68), y0 + 0.52, Z(0, 0.68), 0.52, ry);
        P.addBox(X(1.5, -0.4), y0 + 0.65, Z(1.5, -0.4), 0.05, 0.05, 1.9, ry, 0x4a3a28);
        P.addBox(X(1.5, 0.4), y0 + 0.65, Z(1.5, 0.4), 0.05, 0.05, 1.9, ry, 0x4a3a28);
        legs(2.1, 0.35, 0.9);
        P.addBox(X(2.15, 0), y0 + 1.05, Z(2.15, 0), 0.36, 0.55, 0.24, ry, 0xf0ebdd, 0.4);
        P.addBall(X(2.3, 0), y0 + 1.5, Z(2.3, 0), 0.13, skin);
      }
    }
  }

  // ---- P06 kids --------------------------------------------------------------------------------

  private buildKidSpots(): void {
    let n = 0;
    for (const r of this.d.routes) {
      if (!r.closed) continue;
      let last = -1e9;
      for (let s = 20; s < r.length - 20; s += 5) {
        if (s - last < 90) continue;
        const c = r.at(s);
        if (c.half > 3.4) continue;
        // Straight stretch only.
        const a = r.at(s - 9);
        const b = r.at(s + 9);
        if (Math.abs(a.tx * b.tz - a.tz * b.tx) > 0.02) continue;
        last = s;
        this.spots.push({
          x: c.x,
          z: c.z,
          tx: c.tx,
          tz: c.tz,
          half: c.half,
          kind: n++ % 2 === 0 ? 'cricket' : 'football',
        });
        this.spotRoads.push({ route: r, s });
      }
    }
  }

  private updateKids(dt: number, focus: { x: number; z: number }, hints: RoadHint[]): void {
    const hour = this.d.hour();
    const playing = hour >= 8 && hour < 19 && this.d.rain() < 0.4;
    this.kidTimer -= dt;
    if (this.kidTimer <= 0) {
      this.kidTimer = 1;
      this.activeGames = playing
        ? this.spots
            .map((s, i) => ({ i, d: Math.hypot(s.x - focus.x, s.z - focus.z) }))
            .filter((e) => e.d < KID_RANGE)
            .sort((a, b) => a.d - b.d)
            .slice(0, KID_GAMES_ACTIVE)
            .map((e) => e.i)
        : [];
    }
    const vehicles: Vehicle[] = [];
    const bump = this.d.bumper();
    if (bump) vehicles.push(bump);
    for (const i of this.activeGames) {
      const spot = this.spots[i]!;
      let g = this.games.get(i);
      if (!g) this.games.set(i, (g = new KidGame(spot, 4, this.rng)));
      const car = this.d.traffic.nearest(spot.x, spot.z);
      const vs = car ? [...vehicles, { x: car.x, z: car.z, speed: car.v }] : vehicles;
      g.update(dt, vs);
      const road = this.spotRoads[i]!;
      hints.push({
        route: road.route,
        s: road.s,
        v: g.anyOnRoad ? 0.3 : 3,
        length: g.anyOnRoad ? 6 : 2,
      });
    }
  }

  private drawKids(): void {
    const P = this.parts;
    const shirts = [0xd32f2f, 0x1976d2, 0xfdd835, 0x43a047];
    for (const i of this.activeGames) {
      const g = this.games.get(i);
      if (!g) continue;
      const sp = g.spot;
      g.kids.forEach((k, ki) => {
        const w = toWorld(sp, k.u, k.w);
        const bob = k.moving ? Math.abs(Math.sin(this.time * 9 + ki)) * 0.06 : 0;
        P.addBox(w.x, 0.28 + bob, w.z, 0.18, 0.5, 0.18, k.heading, 0x1d2a5a);
        P.addBox(w.x, 0.7 + bob, w.z, 0.3, 0.38, 0.2, k.heading, shirts[ki % shirts.length]!);
        P.addBall(w.x, 1.02 + bob, w.z, 0.11, 0xb87c52);
      });
      const b = toWorld(sp, g.ball.u, g.ball.w);
      P.addBall(b.x, g.ball.y, b.z, 0.11, sp.kind === 'cricket' ? 0xc4162a : 0xf5f5f5);
    }
  }

  // ---- P07 errands -----------------------------------------------------------------------------

  private pedAnchor(p: Pedestrian) {
    return { id: p.id, position: () => this.d.pedestrians.headPosition(p) };
  }

  private updateErrands(dt: number, focus: { x: number; z: number }): void {
    const e = this.errands;
    // Make an offer now and then to a friendly stranger standing close by.
    this.offerTimer -= dt;
    if (
      this.offerTimer <= 0 &&
      e.phase === 'idle' &&
      e.cooldown <= 0 &&
      this.d.onFoot() &&
      !this.d.calm() &&
      this.d.wanted() === 0
    ) {
      this.offerTimer = 5;
      const ped = this.d.pedestrians.nearest(focus.x, focus.z, 6);
      if (
        ped &&
        ped.state !== 'knocked' &&
        !ped.claimed &&
        !(ped.fleeTimer ?? 0) &&
        this.rng() < 0.4
      ) {
        const r = ped.model.root.position;
        const errand = generateErrand(
          Math.floor(this.rng() * 2147483647),
          { x: r.x, z: r.z },
          this.d.stalls,
          this.d.places,
        );
        if (errand && e.offer(errand)) {
          this.offerPed = ped;
          this.d.pedestrians.chatWith(ped, focus.x, focus.z, 20);
          this.d.say('errand-offer', this.pedAnchor(ped));
          this.d.notify(
            errand.title.bn,
            `${errand.title.en} · press X to accept (₹${errand.reward})`,
            'info',
          );
        }
      }
    }
    if (e.phase === 'offered' && this.offerPed) {
      const r = this.offerPed.model.root.position;
      if (Math.hypot(r.x - focus.x, r.z - focus.z) > 14) e.decline();
    }
    for (const ev of e.update(dt, focus)) {
      if (ev.type === 'stage') {
        this.d.chime(true);
        this.d.notify('পেয়েছি!', `${ev.stop.label.en}: now take it back`, 'good');
      } else if (ev.type === 'complete') {
        this.d.addMoney(ev.errand.reward);
        this.d.onHelp();
        this.gossip.record('helped', this.time);
        this.d.chime(true);
        this.d.say('errand-done');
        this.d.notify('কাজ শেষ!', `Errand done: +₹${ev.errand.reward}`, 'good');
      } else if (ev.type === 'failed') {
        this.d.chime(false);
        this.d.notify('সময় শেষ', 'The errand lapsed', 'bad');
      }
    }
    if (e.phase === 'idle') this.offerPed = null;
    if (e.phase === 'active') {
      if (!this.reminded && e.timer < 60) {
        this.reminded = true;
        this.d.say('errand-reminder');
      }
    } else this.reminded = false;
    const t = e.target;
    this.beam.visible = !!t;
    if (t) this.beam.position.set(t.x, 20, t.z);
  }

  // ---- public hooks ----------------------------------------------------------------------------

  /** X: accept an offered errand, else chat with the nearest pedestrian (gossip). True if handled. */
  talk(): boolean {
    const f = this.d.focus();
    const e = this.errands;
    if (e.phase === 'offered' && this.offerPed) {
      const r = this.offerPed.model.root.position;
      if (Math.hypot(r.x - f.x, r.z - f.z) < 7) {
        const ev = e.accept();
        if (ev && ev.type === 'accepted') {
          this.d.chime(true);
          this.d.notify(
            'কাজ নিলে',
            `${ev.errand.title.en}: follow the gold beam / map marker`,
            'info',
          );
          return true;
        }
      }
    }
    const ped = this.d.pedestrians.nearest(f.x, f.z, 3.5);
    if (!ped || ped.state === 'knocked') return false;
    const ctx = this.chatContext(1) ?? 'player-near-npc';
    const said = this.d.say(ctx, this.pedAnchor(ped));
    if (said) this.d.pedestrians.chatWith(ped, f.x, f.z);
    return said;
  }

  prompt(): string {
    const e = this.errands;
    if (e.phase === 'offered' && e.errand && this.offerPed) {
      const f = this.d.focus();
      const r = this.offerPed.model.root.position;
      if (Math.hypot(r.x - f.x, r.z - f.z) < 7)
        return `X · কাজ নাও (Errand) · ${e.errand.title.en} · ₹${e.errand.reward}`;
    }
    return '';
  }

  /** A gossip context about something you did lately, with the given chance, else null. */
  chatContext(chance = 0.4): string | null {
    if (this.rng() >= chance) return null;
    return this.gossip.pick(this.time, this.rng());
  }

  onDeed(type: DeedType): void {
    this.gossip.record(type, this.time);
  }

  onArrest(): void {
    this.gossip.record('arrested', this.time);
    this.errands.abandon();
  }

  blips(list: Blip[]): void {
    const t = this.errands.target;
    if (t) list.push({ x: t.x, z: t.z, color: '#ffd34d', shape: 'diamond', edge: true });
  }

  /** Counts for tests and the F3 overlay. */
  get stats(): { queues: number; roadUsers: number; kidGames: number; errand: string } {
    return {
      queues: this.active.length,
      roadUsers: this.users.filter((u) => u.active).length,
      kidGames: this.activeGames.length,
      errand: this.errands.phase,
    };
  }

  update(dt: number): void {
    this.time += dt;
    const f = this.d.focus();
    const hour = this.d.hour();
    this.d.pedestrians.setHour(hour);
    if (this.time % 1 < dt) this.watcher.observe(this.d.counters(), this.time, this.gossip);
    this.updateQueues(dt, f);
    this.updateRoadUsers(dt, f);
    this.updateKids(dt, f, this.d.traffic.hints);
    this.parts.begin();
    this.drawRoadUsers();
    this.drawKids();
    this.parts.end();
    this.updateErrands(dt, f);
  }
}
