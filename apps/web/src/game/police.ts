import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/physicsWorld';
import type { Route } from '../npc/route';
import { Vehicle } from '../vehicles/vehicle';
import { POLICE, groundOffset } from '../vehicles/vehicleSpecs';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface PoliceEvents {
  /** The chase ended: 'busted' (they caught you) or 'escaped'. */
  onEnd?: (result: 'busted' | 'escaped') => void;
}

interface Cop {
  car: Vehicle;
  light: THREE.Mesh;
  light2: THREE.Mesh;
  stuck: number;
  reverse: number;
  reverseSteer: number;
}

/** Steering/throttle for a chasing car: head for the target, swerve away from walls. */
export function chaseControls(
  heading: number,
  to: { x: number; z: number },
  speed: number,
  clearance: { ahead: number; left: number; right: number },
): { throttle: number; steer: number } {
  let desired = Math.atan2(to.x, to.z);
  // Avoid walls: bend the desired heading towards the more open side.
  if (clearance.ahead < 10) {
    const away = clearance.left > clearance.right ? 1 : -1; // +heading = turning left
    desired = heading + away * 1.0;
  }
  const err = wrap(desired - heading);
  const dist = Math.hypot(to.x, to.z);
  const steer = clamp(-err * 2.2, -1, 1);
  let throttle = Math.abs(err) > 1.2 ? 0.35 : 1;
  if (dist < 7 && speed > 10) throttle = -0.5;
  if (clearance.ahead < 4) throttle = Math.min(throttle, 0.2);
  return { throttle, steer };
}

/**
 * Cartoon police chase: a couple of police cars drive at the player. If they stay close for a few
 * seconds the player is "busted" (a small fine); getting far away for a while ends the chase.
 */
export class PoliceChase {
  readonly group = new THREE.Group();
  private cops: Cop[] = [];
  active = false;
  private caught = 0;
  private lost = 0;
  private flash = 0;
  /** Distance to the nearest police car (for HUD / siren volume). */
  nearest = Infinity;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly routes: Route[],
    private readonly events: PoliceEvents = {},
  ) {}

  /** All police vehicles (so the session can step and sync them). */
  get vehicles(): Vehicle[] {
    return this.cops.map((c) => c.car);
  }

  start(player: THREE.Vector3, count = 2): void {
    if (this.active) return;
    this.active = true;
    this.caught = 0;
    this.lost = 0;
    for (let i = 0; i < count; i++) {
      const spot = this.findSpawn(player, 60 + i * 25);
      const car = new Vehicle(
        this.physics.world,
        POLICE,
        { x: spot.x, y: -groundOffset(POLICE) + 0.15, z: spot.z },
        spot.heading,
      );
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false });
      const mat2 = new THREE.MeshBasicMaterial({ color: 0x2255ff, toneMapped: false });
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), mat);
      const light2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), mat2);
      light.position.set(-0.3, 0.8, -0.15);
      light2.position.set(0.3, 0.8, -0.15);
      car.root.add(light, light2);
      car.occupied = true; // driven by AI
      this.group.add(car.root);
      this.cops.push({ car, light, light2, stuck: 0, reverse: 0, reverseSteer: 1 });
    }
  }

  /** Picks a point on a route roughly `dist` metres from the player. */
  private findSpawn(
    player: THREE.Vector3,
    dist: number,
  ): { x: number; z: number; heading: number } {
    let best = { x: player.x + dist, z: player.z, heading: 0, err: Infinity };
    for (const r of this.routes) {
      if (!r.closed) continue;
      for (let s = 0; s < r.length; s += 25) {
        const p = r.at(s);
        const err = Math.abs(Math.hypot(p.x - player.x, p.z - player.z) - dist);
        if (err < best.err)
          best = { x: p.x + p.nx * 1.9, z: p.z + p.nz * 1.9, heading: p.heading, err };
      }
    }
    return best;
  }

  stop(): void {
    this.active = false;
    for (const c of this.cops) {
      this.group.remove(c.car.root);
      c.car.physics.dispose();
    }
    this.cops = [];
    this.nearest = Infinity;
  }

  update(dt: number, player: THREE.Vector3, playerSpeed: number): void {
    if (!this.active) return;
    this.flash += dt;
    this.nearest = Infinity;
    let anyClose = false;
    for (const c of this.cops) {
      const body = c.car.physics;
      const pos = c.car.position;
      const to = { x: player.x - pos.x, z: player.z - pos.z };
      const dist = Math.hypot(to.x, to.z);
      this.nearest = Math.min(this.nearest, dist);
      const fwd = body.forward();
      const speed = body.forwardSpeed();

      const ray = (angle: number) => {
        const h = body.heading() + angle;
        const hit = this.physics.castRay(
          { x: pos.x, y: pos.y + 0.2, z: pos.z },
          { x: Math.sin(h), y: 0, z: Math.cos(h) },
          14,
          body.body,
        );
        return hit ?? 14;
      };
      void fwd;
      const ctl = chaseControls(body.heading(), to, speed, {
        ahead: ray(0),
        left: ray(0.6),
        right: ray(-0.6),
      });

      // Unstick: if barely moving while trying to drive, back up with the wheel turned.
      c.stuck = Math.abs(speed) < 1 && dist > 8 ? c.stuck + dt : 0;
      if (c.stuck > 1.6) {
        c.reverse = 1.4;
        c.reverseSteer = Math.random() < 0.5 ? 1 : -1;
        c.stuck = 0;
      }
      if (c.reverse > 0) {
        c.reverse -= dt;
        body.input = { throttle: -1, steer: c.reverseSteer, handbrake: false };
      } else {
        body.input = { throttle: ctl.throttle, steer: ctl.steer, handbrake: false };
      }

      const on = Math.floor(this.flash * 6) % 2 === 0;
      (c.light.material as THREE.MeshBasicMaterial).color.setRGB(on ? 4 : 0.2, 0.1, 0.1);
      (c.light2.material as THREE.MeshBasicMaterial).color.setRGB(0.1, 0.2, on ? 0.2 : 4);

      if (dist < 6.5) anyClose = true;
    }

    // Caught: stay within reach and (nearly) stopped, or boxed in for long enough.
    this.caught = anyClose && playerSpeed < 12 ? this.caught + dt : Math.max(0, this.caught - dt);
    this.lost = this.nearest > 150 ? this.lost + dt : 0;
    if (this.caught > 3) this.finish('busted');
    else if (this.lost > 6) this.finish('escaped');
  }

  /** Called when chaos has cooled below the end threshold. */
  calmDown(): void {
    if (this.active) this.finish('escaped');
  }

  /** 0..1 progress towards being busted (for HUD feedback). */
  get bustProgress(): number {
    return clamp(this.caught / 3, 0, 1);
  }

  private finish(result: 'busted' | 'escaped'): void {
    this.stop();
    this.events.onEnd?.(result);
  }
}
