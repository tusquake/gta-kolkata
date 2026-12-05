import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { createTrafficVisual } from '../vehicles/vehicleModels';
import {
  AMBASSADOR,
  AUTO,
  BIKE,
  BUS,
  CYCLE_RICKSHAW,
  MINIBUS,
  RICKSHAW,
  SCOOTER,
  TAXI,
  TOTO,
  TRUCK,
  groundOffset,
  type VehicleSpec,
} from '../vehicles/vehicleSpecs';
import {
  activeCars,
  honkCooldown,
  honkDelay,
  jamLevel,
  jamSpeedMultiplier,
} from '../world/realism/trafficCurve';
import { VehicleLights, blinkPhase, indicatorForTurn } from '../vehicles/lights';
import { followCap, FOLLOW_RANGE } from '../people/roadUsers';
import type { Route } from './route';
import type { TrafficLights } from './trafficLights';

/** Left-hand traffic: the lane centre sits this far left of the road centre line. */
const LANE_OFFSET = 1.9;
const MIN_GAP = 2.5;
const BRAKE = 7;
const ACCEL = 2.6;

/** Highest speed from which the car can still stop within `gap` metres (minus a safety margin). */
export function safeSpeed(gap: number, brake = BRAKE, minGap = MIN_GAP): number {
  return Math.sqrt(Math.max(0, 2 * brake * (gap - minGap)));
}

/** Eases speed towards a target with separate acceleration and braking limits. */
export function stepSpeed(
  v: number,
  target: number,
  dt: number,
  accel = ACCEL,
  brake = BRAKE,
): number {
  return target > v ? Math.min(target, v + accel * dt) : Math.max(target, v - brake * dt);
}

/** An ambulance this close behind (m) makes traffic slow down and pull over. */
export const EMERGENCY_RANGE = 40;
/** Closer than this the yielding car stops. */
export const EMERGENCY_STOP_RANGE = 12;
/** The ambulance must be within this lateral distance (m) of the car's lane to matter. */
export const EMERGENCY_LATERAL = 9;
const EMERGENCY_CREEP = 2.5;
/** Extra metres a yielding car shifts towards the kerb (left). */
const PULL_OVER = 1.1;

/**
 * Speed limit (m/s) a car must respect for an emergency vehicle with its siren on, or Infinity.
 * The car is at (cx, cz) heading along the unit tangent (tx, tz); the siren is at (ex, ez).
 * Only vehicles ahead of the siren (it is behind them, up to ~EMERGENCY_RANGE) yield.
 */
export function emergencySpeedCap(
  cx: number,
  cz: number,
  tx: number,
  tz: number,
  ex: number,
  ez: number,
): number {
  const dx = ex - cx;
  const dz = ez - cz;
  const behind = -(dx * tx + dz * tz); // metres the siren is behind the car
  const lateral = Math.abs(dx * -tz + dz * tx);
  if (behind < -2 || behind > EMERGENCY_RANGE || lateral > EMERGENCY_LATERAL) return Infinity;
  return behind < EMERGENCY_STOP_RANGE ? 0 : EMERGENCY_CREEP;
}

interface Car {
  route: Route;
  spec: VehicleSpec;
  s: number;
  v: number;
  desired: number;
  length: number;
  visual: ReturnType<typeof createTrafficVisual>;
  /** Headlamps, brake lights and indicators (visual only). */
  lights: VehicleLights | null;
  /** Slowing down this frame (brake lights on). */
  braking: boolean;
  body: RAPIER.RigidBody;
  blockedFor: number;
  honkCooldown: number;
  yawBoost: number;
  /** 0..1 progress of pulling over for an ambulance. */
  pull: number;
  removed: boolean;
  /** Off the road for now (quiet hours): hidden, parked far below, ignored by everything. */
  dormant: boolean;
}

/** A traffic vehicle near the player (see Traffic.nearestCar). */
export interface TrafficCarInfo {
  id: number;
  spec: VehicleSpec;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  distance: number;
}

export interface TrafficEvents {
  onHonk?: (pos: THREE.Vector3, spec: VehicleSpec) => void;
}

/** A slow road user (cyclist, handcart, playing kids) that cars ahead of it must queue behind. */
export interface RoadHint {
  route: Route;
  s: number;
  /** Their speed in m/s (cars follow at about this pace). */
  v: number;
  /** Length along the road (m). */
  length: number;
}

/** What traffic needs to know about the player to avoid running into them. */
export interface PlayerObstacle {
  x: number;
  z: number;
}

const MIX: [VehicleSpec, number][] = [
  [TAXI, 0.3],
  [AMBASSADOR, 0.1],
  [AUTO, 0.13],
  [TOTO, 0.12],
  [BIKE, 0.07],
  [SCOOTER, 0.06],
  [BUS, 0.07],
  [MINIBUS, 0.05],
  [TRUCK, 0.04],
  [RICKSHAW, 0.03],
  [CYCLE_RICKSHAW, 0.03],
];

/**
 * Kinematic NPC traffic: cars follow left-lane routes, keep their distance, stop for red lights
 * and for the player, and honk when stuck. Each car has a kinematic Rapier body so the player's
 * vehicle collides with it (cartoon bumps, no damage).
 */
export class Traffic {
  readonly group = new THREE.Group();
  private readonly cars: Car[] = [];
  private lastHornTime = -10;
  private clock = 0;
  private emergency: { x: number; z: number } | null = null;
  private readonly respawns: { route: Route; spec: VehicleSpec; due: number }[] = [];
  /** 0..1 how jammed the avenues are (rush hour). */
  private jam = 0;
  private targetActive = Infinity;
  private fleetTimer = 0;
  private lastJamHonk = -10;
  /** Slow road users on the route network; people/peopleHub.ts refreshes this each frame. */
  readonly hints: RoadHint[] = [];
  /** Night or heavy rain: traffic switches its headlamps on (set by the lights hub). */
  headlights = false;

  constructor(
    private readonly world: RAPIER.World,
    routes: Route[],
    private readonly lights: TrafficLights,
    count: number,
    private readonly events: TrafficEvents = {},
    rng: () => number = Math.random,
  ) {
    this.group.name = 'traffic';
    const drivable = routes.filter((r) => r.closed || r.length > 100);
    for (let i = 0; i < count; i++) {
      const route = drivable[i % drivable.length]!;
      let r = rng() * MIX.reduce((a, m) => a + m[1], 0);
      let spec = TAXI;
      for (const [sp, w] of MIX) {
        if ((r -= w) <= 0) {
          spec = sp;
          break;
        }
      }
      this.spawn(route, spec, rng);
    }
    this.spreadOut();
  }

  /** Current jam level 0..1. */
  get jamAmount(): number {
    return this.jam;
  }

  /** Cars currently on the road (not parked for quiet hours or borrowed by the player). */
  get activeCount(): number {
    let n = 0;
    for (const c of this.cars) if (!c.removed && !c.dormant) n++;
    return n;
  }

  /** W05: tell traffic the hour; it follows the rush-hour density curve and jam level. */
  setHour(hour: number): void {
    this.jam = jamLevel(hour);
    let fleet = 0;
    for (const c of this.cars) if (!c.removed) fleet++;
    this.targetActive = activeCars(fleet, hour);
  }

  /** Adds or removes one car at a time (out of the player's sight) to follow the density curve. */
  private adjustFleet(dt: number, player: PlayerObstacle | null): void {
    this.fleetTimer -= dt;
    if (this.fleetTimer > 0 || this.targetActive === Infinity) return;
    this.fleetTimer = 0.6;
    const active = this.activeCount;
    const dist = (c: Car): number => {
      if (!player) return Infinity;
      const p = c.route.at(c.s);
      return Math.hypot(p.x - player.x, p.z - player.z);
    };
    if (active > this.targetActive) {
      let pick: Car | null = null;
      let far = 90;
      for (const c of this.cars) {
        if (c.removed || c.dormant) continue;
        const d = dist(c);
        if (d > far) {
          far = d;
          pick = c;
        }
      }
      if (!pick) return;
      pick.dormant = true;
      pick.visual.root.visible = false;
      pick.body.setNextKinematicTranslation({ x: 0, y: -300, z: 0 });
    } else if (active < this.targetActive) {
      const car = this.cars.find((c) => c.dormant && !c.removed);
      if (!car) return;
      for (let k = 0; k < 12; k++) {
        car.s = Math.random() * car.route.length;
        if (dist(car) > 120) break;
      }
      if (dist(car) <= 120) return; // no safe spot this time
      car.dormant = false;
      car.v = car.desired * 0.7;
      car.blockedFor = 0;
      car.visual.root.visible = true;
    }
  }

  get count(): number {
    return this.cars.length;
  }

  private spawn(route: Route, base0: VehicleSpec, rng: () => number): void {
    // Private buses and autos come in assorted liveries.
    const liveries =
      base0.id === 'bus'
        ? [0x1f5fa8, 0xd9a400, 0xc0392b, 0x2e7d32]
        : base0.id === 'auto'
          ? [0x2e7d32, 0xf2b705, 0x1f5fa8]
          : base0.id === 'ambassador'
            ? [0xf3ead2, 0xf5f5f5, 0x1f4f9a, 0x2e7d32]
            : [base0.paint];
    const spec = { ...base0, paint: liveries[Math.floor(rng() * liveries.length)]! };
    const visual = createTrafficVisual(spec);
    const lights = spec.category === 'road' ? new VehicleLights(spec, false) : null;
    if (lights) visual.root.add(lights.group);
    this.group.add(visual.root);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(spec.half.x, spec.half.y + 0.5, spec.half.z).setTranslation(
        0,
        0.2,
        0,
      ),
      body,
    );
    const speeds: Record<string, number> = {
      bus: 9,
      rickshaw: 3.5,
      auto: 8,
      toto: 6.5,
      bike: 11,
      truck: 8,
      scooter: 9,
      minibus: 9,
      ambassador: 10,
      'cycle-rickshaw': 3.5,
    };
    const base = speeds[spec.id] ?? 10;
    this.cars.push({
      route,
      spec,
      s: 0,
      v: 0,
      desired: base * (0.85 + rng() * 0.3),
      length: spec.bodyLength + 1,
      visual,
      lights,
      braking: false,
      body,
      removed: false,
      dormant: false,
      blockedFor: 0,
      honkCooldown: rng() * 5,
      yawBoost: 0,
      pull: 0,
    });
  }

  /** Evenly distributes cars along their routes at the start. */
  private spreadOut(): void {
    const byRoute = new Map<Route, Car[]>();
    for (const c of this.cars) {
      if (!c.removed) byRoute.set(c.route, [...(byRoute.get(c.route) ?? []), c]);
    }
    for (const [route, list] of byRoute) {
      list.forEach((c, i) => {
        c.s = route.closed
          ? (i / list.length) * route.length
          : 20 + (i / list.length) * (route.length - 40);
        c.v = c.desired * 0.7;
      });
    }
    this.place(0);
  }

  /** Car horn heard near the player: nearby cars ahead nudge forward a little faster. */
  onPlayerHorn(x: number, z: number, time: number): void {
    this.lastHornTime = time;
    for (const c of this.cars) {
      const p = c.route.at(c.s);
      if (Math.hypot(p.x - x, p.z - z) < 25) c.yawBoost = 2.5;
    }
  }

  /**
   * An emergency vehicle (ambulance with its siren on) is at this position, or null when no siren
   * is sounding. Cars with it within ~40 m behind them slow down, pull over left and stop when it
   * gets close; they pull away again once it has passed.
   */
  setEmergency(pos: { x: number; z: number } | null): void {
    this.emergency = pos ? { x: pos.x, z: pos.z } : null;
  }

  /** Number of cars currently slowed for an emergency vehicle. */
  get yieldingCount(): number {
    let n = 0;
    for (const c of this.cars) if (!c.removed && c.pull > 0.05) n++;
    return n;
  }

  update(dt: number, time: number, player: PlayerObstacle | null): void {
    this.clock = time;
    this.adjustFleet(dt, player);
    for (let i = this.respawns.length - 1; i >= 0; i--) {
      const r = this.respawns[i]!;
      if (r.due > time) continue;
      this.respawns.splice(i, 1);
      this.spawn(r.route, r.spec, Math.random);
      const car = this.cars[this.cars.length - 1]!;
      // Join the road well away from the player.
      for (let k = 0; k < 12; k++) {
        car.s = Math.random() * r.route.length;
        const p = r.route.at(car.s);
        if (!player || Math.hypot(p.x - player.x, p.z - player.z) > 120) break;
      }
      car.v = car.desired * 0.7;
    }
    // Cars grouped by route and ordered by position so each knows its leader.
    const byRoute = new Map<Route, Car[]>();
    for (const c of this.cars) {
      if (c.removed || c.dormant) continue;
      let l = byRoute.get(c.route);
      if (!l) byRoute.set(c.route, (l = []));
      l.push(c);
    }
    for (const [route, list] of byRoute) {
      list.sort((a, b) => a.s - b.s);
      list.forEach((c, i) => {
        const leader = route.closed ? list[(i + 1) % list.length]! : list[i + 1];
        let gap = Infinity;
        let blockedByPlayer = false;
        if (leader && leader !== c) {
          gap = route.forwardDistance(c.s, leader.s) - (c.length + leader.length) / 2;
        }

        // Red / yellow light ahead.
        for (const cr of this.lights.crossings) {
          if (cr.route !== route) continue;
          const toStop = route.forwardDistance(c.s, cr.s) - cr.half - 3.5 - c.spec.bodyLength / 2;
          if (toStop < -1 || toStop > 60) continue;
          const st = this.lights.state(cr.index, time);
          const canStopOnYellow = toStop > (c.v * c.v) / (2 * BRAKE * 0.8);
          if (st === 'red' || (st === 'yellow' && canStopOnYellow))
            gap = Math.min(gap, toStop + MIN_GAP);
        }

        // The player (on foot or in a vehicle) standing in our lane ahead.
        if (player) {
          const p = route.at(c.s);
          const dx = player.x - p.x;
          const dz = player.z - p.z;
          const ahead = dx * p.tx + dz * p.tz;
          const lateral = Math.abs(dx * p.nx + dz * p.nz - LANE_OFFSET);
          if (ahead > 0 && ahead < 22 && lateral < 2.4) {
            gap = Math.min(gap, ahead - c.spec.bodyLength / 2 - 1.2);
            blockedByPlayer = true;
          }
        }

        // Emergency vehicle behind us: slow down and drift to the kerb.
        let cap = Infinity;
        if (this.emergency) {
          const p = route.at(c.s);
          cap = emergencySpeedCap(p.x, p.z, p.tx, p.tz, this.emergency.x, this.emergency.z);
        }
        // Slow road users ahead (cyclists, handcarts, playing kids): queue up behind them.
        for (const h of this.hints) {
          if (h.route !== route) continue;
          const ahead = route.forwardDistance(c.s, h.s);
          if (ahead < 0 || ahead > FOLLOW_RANGE + 6) continue;
          const g = ahead - (c.length + h.length) / 2 - 0.8;
          gap = Math.min(gap, g);
          cap = Math.min(cap, followCap(g, h.v));
        }
        c.pull = Math.min(1, Math.max(0, c.pull + (cap < Infinity ? 0.7 : -0.5) * dt));

        const boost = c.yawBoost > 0 ? 1.25 : 1;
        c.yawBoost = Math.max(0, c.yawBoost - dt);
        const jamMul = jamSpeedMultiplier(this.jam, c.s, time);
        const nv = stepSpeed(c.v, Math.min(c.desired * boost * jamMul, safeSpeed(gap), cap), dt);
        c.braking = nv < c.v - 0.5 * dt && c.v > 0.3;
        c.v = nv;
        c.s += c.v * dt;
        if (!route.closed && c.s > route.length - 5) c.s = 5; // open routes recycle at the end

        // Honk when stuck behind the player, or (in a jam) nose to tail near the player.
        const jamStuck = this.jam > 0.3 && gap < 3.5 && c.v < 0.8;
        const stuck = blockedByPlayer ? c.v < 0.4 : jamStuck;
        c.blockedFor = stuck ? c.blockedFor + dt : 0;
        c.honkCooldown -= dt;
        if (c.blockedFor > honkDelay(this.jam) && c.honkCooldown <= 0) {
          const p = route.at(c.s);
          const near = player ? Math.hypot(p.x - player.x, p.z - player.z) < 50 : false;
          if (blockedByPlayer || (near && time - this.lastJamHonk > 1.2)) {
            c.honkCooldown = honkCooldown(this.jam, Math.random());
            if (!blockedByPlayer) this.lastJamHonk = time;
            this.events.onHonk?.(new THREE.Vector3(p.x, p.y, p.z), c.spec);
          }
        }
      });
    }
    this.place(dt);
  }

  /** Writes car poses to meshes and kinematic bodies. */
  private place(dt: number): void {
    for (const c of this.cars) {
      if (c.removed || c.dormant) continue;
      const p = c.route.at(c.s);
      const lane = LANE_OFFSET + c.pull * PULL_OVER;
      const x = p.x + p.nx * lane;
      const z = p.z + p.nz * lane;
      const y = p.y - groundOffset(c.spec) + 0.02;
      c.visual.root.position.set(x, y, z);
      c.visual.root.rotation.y = p.heading;
      c.visual.roll(c.s);
      if (c.lights) {
        // Indicator: the route is about to turn (heading change over the next few metres).
        const ahead = c.route.at(c.s + 7 + c.v);
        let dh = ahead.heading - p.heading;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        c.lights.set({
          headlights: this.headlights,
          braking: c.braking,
          indicator: indicatorForTurn(dh),
          blink: blinkPhase(this.clock + c.s * 0.013),
        });
      }
      void dt;
      c.body.setNextKinematicTranslation({ x, y, z });
      const h = p.heading / 2;
      c.body.setNextKinematicRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
    }
  }

  /** Nearest car to a point (used by missions: the runaway auto, police). */
  nearest(x: number, z: number): { x: number; z: number; v: number } | null {
    let best: Car | null = null;
    let bd = Infinity;
    for (const c of this.cars) {
      if (c.removed || c.dormant) continue;
      const p = c.route.at(c.s);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (!best) return null;
    const p = best.route.at(best.s);
    return { x: p.x, z: p.z, v: best.v };
  }

  /** The traffic vehicle whose footprint is within `reach` metres of a point, if any. */
  nearestCar(x: number, z: number, reach: number): TrafficCarInfo | null {
    let best: TrafficCarInfo | null = null;
    for (const c of this.cars) {
      if (c.removed || c.dormant) continue;
      const p = c.route.at(c.s);
      const lane = LANE_OFFSET + c.pull * PULL_OVER;
      const cx = p.x + p.nx * lane;
      const cz = p.z + p.nz * lane;
      // Footprint distance: along/across the car's own axes.
      const dx = x - cx;
      const dz = z - cz;
      const along = Math.abs(dx * p.tx + dz * p.tz);
      const across = Math.abs(dx * p.nx + dz * p.nz);
      const d = Math.hypot(
        Math.max(along - c.spec.bodyLength / 2, 0),
        Math.max(across - (c.spec.half.x + 0.35), 0),
      );
      if (d <= reach && (!best || d < best.distance)) {
        best = {
          id: this.cars.indexOf(c),
          spec: c.spec,
          x: cx,
          y: p.y,
          z: cz,
          heading: p.heading,
          speed: c.v,
          distance: d,
        };
      }
    }
    return best;
  }

  /**
   * Removes a traffic car from the road (the player is borrowing it); a replacement joins the
   * traffic elsewhere after a while so the streets stay busy.
   */
  take(id: number): void {
    const c = this.cars[id];
    if (!c || c.removed) return;
    c.removed = true;
    c.visual.root.visible = false;
    this.world.removeRigidBody(c.body);
    this.respawns.push({ route: c.route, spec: c.spec, due: this.clock + 25 });
  }

  get lastHorn(): number {
    return this.lastHornTime;
  }
}
