import * as THREE from 'three';
import { CharacterModel } from '../characters/characterModel';
import {
  acceptSpot,
  attractionAt,
  crowdScale,
  idleRate,
  preferredDir,
  type Hotspot,
} from '../people/routines';
import type { Route } from './route';
import type { TrafficLights } from './trafficLights';

const WALK = 1.35;
/** Closer than this (metres) a pedestrian gets the full model. */
const DETAIL_RANGE = 32;
/** Distance of the pavement walking line from the kerb-side road edge. */
const PAVEMENT = 1.0;

type PedState = 'walk' | 'idle' | 'wait' | 'cross' | 'knocked';

export interface Pedestrian {
  id: string;
  route: Route;
  model: CharacterModel;
  s: number;
  dir: 1 | -1;
  /** +1 = left pavement of the route direction, -1 = right pavement. */
  side: 1 | -1;
  state: PedState;
  timer: number;
  speed: number;
  crossProgress: number;
  lastCrossing: number;
  crossing: number;
  heading: number;
  /** Seconds before this pedestrian may be knocked down again. */
  immune: number;
  /** While set (and idle) the pedestrian turns to this point: they are talking to the player. */
  lookAt?: { x: number; z: number };
  /** Seconds left of running away after being hit or scared (combat). */
  fleeTimer?: number;
  /** 1 right after a light hit, decays to 0: a small cartoon stagger. */
  flinch?: number;
  /** Taken over by a fighter (combat/fighters.ts): hidden and not simulated until released. */
  claimed?: boolean;
}

export interface PedestrianEvents {
  onKnocked?: (p: Pedestrian) => void;
  onStartled?: (p: Pedestrian) => void;
}

/** A moving vehicle that can bump pedestrians (cartoon tumble, no harm). */
export interface Bumper {
  x: number;
  z: number;
  speed: number;
}

/**
 * Pavement pedestrians: walk the routes' kerbs, stop for a chat now and then, wait for a red
 * light before crossing, and tumble comically (then get up) if a vehicle bumps them.
 */
export class Pedestrians {
  readonly group = new THREE.Group();
  readonly list: Pedestrian[] = [];
  private readonly tmp = new THREE.Vector3();

  private readonly routes: Route[];

  constructor(
    routes: Route[],
    private readonly lights: TrafficLights,
    count: number,
    private readonly events: PedestrianEvents = {},
    private readonly rng: () => number = Math.random,
  ) {
    this.group.name = 'pedestrians';
    this.routes = routes.filter((r) => r.closed);
    const walkable = routes.filter((r) => r.closed);
    for (let i = 0; i < count; i++) {
      const route = walkable[i % walkable.length]!;
      const model = CharacterModel.random(rng);
      this.group.add(model.root);
      this.list.push({
        id: `ped-${i}`,
        route,
        model,
        s: rng() * route.length,
        dir: rng() < 0.5 ? 1 : -1,
        side: rng() < 0.5 ? 1 : -1,
        state: 'walk',
        timer: 0,
        speed: WALK * (0.8 + rng() * 0.5),
        crossProgress: 0,
        lastCrossing: -1,
        crossing: -1,
        heading: 0,
        immune: 0,
      });
    }
  }

  /** Changes how many pedestrians are visible/active (quality setting). */
  setActive(n: number): void {
    this.list.forEach((p, i) => (p.model.root.visible = i < n));
    this.activeCount = n;
  }
  private activeCount = Infinity;

  /** P01: places people are drawn to by the hour (people/routines.ts), and the share out and about. */
  private hotspots: Hotspot[] = [];
  private hour = 12;
  private crowd = 1;

  setHotspots(h: Hotspot[]): void {
    this.hotspots = h;
  }

  /** Clock hour 0..24: quieter streets at night, commuters in the morning. */
  setHour(hour: number): void {
    this.hour = hour;
    this.crowd = crowdScale(hour);
  }

  /** A horn nearby: pedestrians stop and look round. */
  onPlayerHorn(x: number, z: number, radius = 18, startle = true): void {
    this.list.forEach((p, i) => {
      if (i >= this.activeCount || p.state === 'knocked') return;
      const m = p.model.root.position;
      if (Math.hypot(m.x - x, m.z - z) < radius && p.state !== 'cross') {
        p.state = 'idle';
        p.timer = 1.6;
        if (startle) this.events.onStartled?.(p);
      }
    });
  }

  /** Makes a pedestrian stop and turn to speak to someone at (x, z). */
  chatWith(p: Pedestrian, x: number, z: number, seconds = 4.5): void {
    if (p.state === 'knocked' || p.state === 'cross') return;
    p.state = 'idle';
    p.timer = Math.max(p.timer, seconds);
    p.lookAt = { x, z };
  }

  nearest(x: number, z: number, maxDist: number): Pedestrian | null {
    let best: Pedestrian | null = null;
    let bd = maxDist * maxDist;
    this.list.forEach((p, i) => {
      if (i >= this.activeCount) return;
      const m = p.model.root.position;
      const d = (m.x - x) ** 2 + (m.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    });
    return best;
  }

  headPosition(p: Pedestrian): THREE.Vector3 {
    return p.model.headPosition(this.tmp);
  }

  update(
    dt: number,
    time: number,
    focus: { x: number; z: number },
    bumper: Bumper | null,
    rain = 0,
  ): void {
    let relocated = 0;
    const limit = Math.floor(this.activeCount * this.crowd);
    this.list.forEach((p, i) => {
      if (i >= this.activeCount) return;
      const root = p.model.root;
      if (i >= limit && p.state !== 'knocked') {
        root.visible = false;
        return;
      }
      if (p.claimed) {
        root.visible = false;
        return;
      }
      const near = Math.hypot(root.position.x - focus.x, root.position.z - focus.z) < 110;
      root.visible = near;
      if (!near && p.state !== 'knocked') {
        // Too far to see: re-seat this pedestrian on a pavement near the player, so the crowd you
        // actually see stays dense wherever you go (a few per frame to avoid hitches).
        if (relocated < 3 && this.relocate(p, focus)) relocated++;
        return;
      }
      p.immune = Math.max(0, p.immune - dt);
      this.step(p, dt, time);
      // Full articulated model only for people close enough to see the detail.
      const dist = Math.hypot(root.position.x - focus.x, root.position.z - focus.z);
      p.model.setDetail(dist < DETAIL_RANGE);
      if (dist < DETAIL_RANGE) p.model.setUmbrella(rain > 0.5 && p.state !== 'knocked');

      if (bumper && p.state !== 'knocked' && p.immune <= 0 && bumper.speed > 2) {
        const m = root.position;
        if (Math.hypot(m.x - bumper.x, m.z - bumper.z) < 1.9) {
          p.state = 'knocked';
          p.timer = 0;
          this.events.onKnocked?.(p);
        }
      }
    });
  }

  /**
   * Combat: a blow lands on `p` from (fromX, fromZ). Light hits make them stagger; `knockdown`
   * sends them tumbling (the same cartoon fall as a vehicle bump). Either way they run away
   * afterwards, and bystanders nearby are startled. Returns false if they can't be hit now.
   */
  strike(p: Pedestrian, fromX: number, fromZ: number, knock: number, knockdown: boolean): boolean {
    if (p.claimed || p.state === 'knocked') return false;
    const r = p.model.root.position;
    const c = p.route.at(p.s);
    // Push along the pavement, away from the attacker.
    const away = (r.x - fromX) * c.tx + (r.z - fromZ) * c.tz;
    p.dir = away >= 0 ? 1 : -1;
    p.s += p.dir * knock;
    p.fleeTimer = 7;
    if (p.state === 'cross' || p.state === 'wait') p.state = 'walk';
    if (knockdown) {
      p.state = 'knocked';
      p.timer = 0;
      p.flinch = 0;
    } else {
      if (p.state === 'idle') p.state = 'walk';
      p.flinch = 1;
    }
    this.scare(r.x, r.z, 9, p);
    return true;
  }

  /** Bystanders within `radius` of (x, z) run away for a few seconds. */
  scare(x: number, z: number, radius: number, except?: Pedestrian): void {
    this.list.forEach((q, i) => {
      if (q === except || i >= this.activeCount || q.claimed) return;
      if (q.state === 'knocked' || q.state === 'cross') return;
      const m = q.model.root.position;
      if (Math.hypot(m.x - x, m.z - z) > radius) return;
      const c = q.route.at(q.s);
      q.dir = (m.x - x) * c.tx + (m.z - z) * c.tz >= 0 ? 1 : -1;
      q.fleeTimer = Math.max(q.fleeTimer ?? 0, 4);
      if (q.state === 'idle' || q.state === 'wait') q.state = 'walk';
    });
  }

  /** Combat takes over / returns a pedestrian (a provoked bystander becomes a fighter). */
  claim(p: Pedestrian): void {
    p.claimed = true;
    p.model.root.visible = false;
  }

  release(p: Pedestrian): void {
    p.claimed = false;
    p.state = 'walk';
    p.fleeTimer = 0;
    p.model.setFall(0);
  }

  /** Puts a pedestrian on a random pavement spot 25-95 m from the focus. Returns false if none found. */
  private relocate(p: Pedestrian, focus: { x: number; z: number }): boolean {
    const routes = this.routes;
    for (let tries = 0; tries < 12; tries++) {
      const r = routes[Math.floor(this.rng() * routes.length)]!;
      const s = this.rng() * r.length;
      const c = r.at(s);
      const d = Math.hypot(c.x - focus.x, c.z - focus.z);
      if (d < 25 || d > 95) continue;
      const att = this.hotspots.length ? attractionAt(this.hour, this.hotspots, c.x, c.z) : null;
      if (att && this.rng() > acceptSpot(att.value)) continue;
      p.route = r;
      p.s = s;
      p.side = this.rng() < 0.5 ? 1 : -1;
      p.dir = this.rng() < 0.5 ? 1 : -1;
      if (att) p.dir = preferredDir(this.hour, { x: c.tx, z: c.tz }, c, att.spot) || p.dir;
      p.state = 'walk';
      p.crossing = -1;
      p.lastCrossing = -1;
      p.crossProgress = 0;
      p.model.root.position.set(c.x, c.y, c.z);
      return true;
    }
    return false;
  }

  private step(p: Pedestrian, dt: number, time: number): void {
    const route = p.route;
    const c = route.at(p.s);
    const width = c.half + PAVEMENT;
    let speed = 0;
    let faceX = c.tx * p.dir;
    let faceZ = c.tz * p.dir;
    p.timer -= dt;
    if (p.fleeTimer) p.fleeTimer = Math.max(0, p.fleeTimer - dt);
    if (p.flinch && p.state !== 'knocked') {
      p.flinch = Math.max(0, p.flinch - dt * 3.5);
      p.model.setFall(p.flinch * 0.32);
    }

    switch (p.state) {
      case 'walk': {
        const root0 = p.model.root.position;
        const fleeing = (p.fleeTimer ?? 0) > 0;
        speed = fleeing ? p.speed * 2.3 : p.speed;
        p.s += p.dir * speed * dt;
        if (!fleeing && this.rng() < dt / 10) {
          // Stops more often near tea stalls, sweet shops and stations at the right hour.
          const near = this.hotspots.length
            ? attractionAt(this.hour, this.hotspots, root0.x, root0.z).value
            : 0;
          if (this.rng() < idleRate(near) * 10) {
            p.state = 'idle';
            p.timer = 3 + this.rng() * 4;
            break;
          }
        }
        // Approaching a crossing on this route?
        for (const cr of this.lights.crossings) {
          if (cr.route !== route || cr.index === p.lastCrossing) continue;
          const ahead =
            p.dir === 1 ? route.forwardDistance(p.s, cr.s) : route.forwardDistance(cr.s, p.s);
          if (ahead < speed * dt * 2 && ahead >= 0) {
            p.lastCrossing = cr.index;
            if (!fleeing && this.rng() < 0.6) {
              p.state = 'wait';
              p.crossing = cr.index;
              p.s = cr.s;
            }
          }
        }
        break;
      }
      case 'idle':
        if (p.lookAt) {
          const r = p.model.root.position;
          faceX = p.lookAt.x - r.x;
          faceZ = p.lookAt.z - r.z;
        }
        if (p.timer <= 0) {
          p.state = 'walk';
          p.lookAt = undefined;
        }
        break;
      case 'wait': {
        faceX = -c.nx * p.side;
        faceZ = -c.nz * p.side;
        const st = this.lights.state(p.crossing, time);
        if (st === 'red') {
          p.state = 'cross';
          p.crossProgress = 0;
        }
        break;
      }
      case 'cross': {
        const st = this.lights.state(p.crossing, time);
        speed = p.speed * (st === 'green' ? 1.8 : 1);
        p.crossProgress = Math.min(1, p.crossProgress + (speed * dt) / (2 * width));
        faceX = -c.nx * p.side;
        faceZ = -c.nz * p.side;
        if (p.crossProgress >= 1) {
          p.side = p.side === 1 ? -1 : 1;
          p.state = 'walk';
        }
        break;
      }
      case 'knocked': {
        // fall (0..0.5s), lie (0.5..3s), get up (3..3.6s)
        p.timer += dt * 2; // counts up (the loop-wide `timer -= dt` cancels half of this)
        const t = p.timer; // seconds since the knock
        const fall = t < 0.5 ? t / 0.5 : t < 3 ? 1 : Math.max(0, 1 - (t - 3) / 0.6);
        p.model.setFall(fall);
        if (t >= 3.6) {
          p.model.setFall(0);
          p.state = 'walk';
          p.immune = 4;
          p.timer = 0;
        }
        break;
      }
    }

    const cc = route.at(p.s);
    const w = cc.half + PAVEMENT;
    const off = p.state === 'cross' ? p.side * w * (1 - 2 * p.crossProgress) : p.side * w;
    const root = p.model.root;
    // Feet rest on the footpath (0.1 m up) except while out on the carriageway.
    const onPavement = Math.abs(off) > cc.half;
    root.position.set(cc.x + cc.nx * off, cc.y + (onPavement ? 0.1 : 0), cc.z + cc.nz * off);
    if (p.state !== 'knocked') {
      const target = Math.atan2(faceX, faceZ);
      let d = target - p.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.heading += d * Math.min(1, 10 * dt);
    }
    root.rotation.y = p.heading;
    if (p.state !== 'knocked') p.model.animate(dt, speed, false);
  }
}
