import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { RIVER_HALF_WIDTH, WATER_LEVEL } from '../world/constants';
import type { DriveInput } from './driveModel';
import { getAnimator } from './modelKit';
import { createVehicleBody } from './vehicleModels';
import type { VehicleLike, VehiclePhysicsLike } from './vehicleLike';
import type { BoatParams, VehicleSpec } from './vehicleSpecs';

/** Fallback handling for a boat spec without explicit parameters. */
const DEFAULT_BOAT: BoatParams = {
  accel: 1,
  maxSpeed: 5,
  reverseMaxSpeed: 1.5,
  drag: 0.3,
  keel: 3,
  turnRate: 0.8,
  yawResponse: 2,
  bob: 0.05,
  roll: 0.04,
};

/** Margin kept between the hull and the quay (m) and the soft zone where the water pushes back. */
const BANK_MARGIN = 1.5;
const SOFT_ZONE = 5;
const MAP_HALF = 430;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Pure arcade boat integrator: a kinematic rigid body on the water plane. Thrust eases the
 * forward speed towards a target, water drag and a keel remove sideways drift, yaw follows the
 * wheel (needs some way on to turn well), and the river banks are soft walls that push the hull
 * back. Bobbing and rolling are cosmetic only (they never move the physics body).
 */
export class BoatPhysics implements VehiclePhysicsLike {
  readonly body: RAPIER.RigidBody;
  input: DriveInput = { throttle: 0, steer: 0, handbrake: true };
  readonly params: BoatParams;
  x: number;
  z: number;
  h: number;
  vx = 0;
  vz = 0;
  yawRate = 0;
  /** Cosmetic motion, read by Boat.sync. */
  bobY = 0;
  roll = 0;
  pitch = 0;
  private time = 0;

  constructor(
    private readonly world: RAPIER.World,
    readonly spec: VehicleSpec,
    position: { x: number; y?: number; z: number },
    heading: number,
  ) {
    this.params = spec.boat ?? DEFAULT_BOAT;
    this.x = position.x;
    this.z = position.z;
    this.h = heading;
    this.confine();
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.x, WATER_LEVEL, this.z),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(spec.half.x, 0.3, spec.half.z).setTranslation(0, -0.2, 0),
      this.body,
    );
    this.writeBody();
  }

  forward(): { x: number; z: number } {
    return { x: Math.sin(this.h), z: Math.cos(this.h) };
  }

  forwardSpeed(): number {
    return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h);
  }

  /** Sideways (drift) speed; positive = towards the driver's right. */
  lateralSpeed(): number {
    return -this.vx * Math.cos(this.h) + this.vz * Math.sin(this.h);
  }

  heading(): number {
    return this.h;
  }

  /** Body up axis including the cosmetic roll and pitch. */
  up(): { x: number; y: number; z: number } {
    const v = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(this.pitch, this.h, this.roll, 'YXZ'),
    );
    return { x: v.x, y: v.y, z: v.z };
  }

  /** Half extent of the hull's footprint along world x for the current heading. */
  private extentX(): number {
    return (
      Math.abs(Math.sin(this.h)) * this.spec.half.z + Math.abs(Math.cos(this.h)) * this.spec.half.x
    );
  }

  private extentZ(): number {
    return (
      Math.abs(Math.cos(this.h)) * this.spec.half.z + Math.abs(Math.sin(this.h)) * this.spec.half.x
    );
  }

  /** Hard limits (the soft wall normally keeps the boat well away from these). */
  private confine(): void {
    const lx = Math.max(0, RIVER_HALF_WIDTH - BANK_MARGIN - this.extentX());
    const lz = Math.max(0, MAP_HALF - this.extentZ());
    if (Math.abs(this.x) > lx) {
      this.x = clamp(this.x, -lx, lx);
      if (Math.sign(this.vx) === Math.sign(this.x)) this.vx = 0;
    }
    if (Math.abs(this.z) > lz) {
      this.z = clamp(this.z, -lz, lz);
      if (Math.sign(this.vz) === Math.sign(this.z)) this.vz = 0;
    }
  }

  /** Call before each physics sub-step. h is the sub-step length. */
  step(h: number): void {
    const p = this.params;
    const t = clamp(this.input.throttle, -1, 1);
    let vF = this.forwardSpeed();
    let vL = this.lateralSpeed();

    if (this.input.handbrake) {
      vF *= Math.exp(-3 * h); // anchor / reverse thrust
    } else if (t !== 0) {
      const target = t > 0 ? t * p.maxSpeed : t * p.reverseMaxSpeed;
      if (vF < target) vF = Math.min(target, vF + p.accel * h * (vF < 0 ? 2 : 1));
      else if (vF > target) vF = Math.max(target, vF - p.accel * h * (t < 0 ? 2 : 0.5));
    } else {
      vF *= Math.exp(-p.drag * h);
    }
    vL *= Math.exp(-p.keel * h);

    // Yaw follows the wheel; steering bites better with way on, a little works at a standstill.
    const way = clamp(Math.abs(vF) / (0.35 * p.maxSpeed), 0.2, 1);
    const dir = vF < -0.2 ? -1 : 1;
    const target = -clamp(this.input.steer, -1, 1) * p.turnRate * way * dir;
    this.yawRate += (target - this.yawRate) * Math.min(1, p.yawResponse * h);
    this.h += this.yawRate * h;

    // Rebuild the world velocity for the new heading (so the keel, not instant teleporting,
    // bleeds off the sideways motion).
    const s = Math.sin(this.h);
    const c = Math.cos(this.h);
    this.vx = s * vF - c * vL;
    this.vz = c * vF + s * vL;

    // Soft river walls: spring inwards inside the soft zone, damp the outward speed.
    const lx = Math.max(0, RIVER_HALF_WIDTH - BANK_MARGIN - this.extentX());
    const pen = Math.abs(this.x) - (lx - SOFT_ZONE);
    if (pen > 0) {
      const side = Math.sign(this.x);
      this.vx -= side * pen * 2 * h * 1.5;
      if (this.vx * side > 0) this.vx *= Math.exp(-(1 + pen) * h);
    }
    this.x += this.vx * h;
    this.z += this.vz * h;
    this.confine();

    // Cosmetic bobbing and lean.
    this.time += h;
    const speedFrac = clamp(Math.abs(vF) / p.maxSpeed, 0, 1);
    this.bobY = Math.sin(this.time * 1.7) * p.bob + Math.sin(this.time * 2.9) * p.bob * 0.4;
    this.roll =
      Math.sin(this.time * 1.3) * p.roll + clamp(this.yawRate * speedFrac * 0.25, -0.12, 0.12);
    this.pitch = Math.sin(this.time * 1.1 + 1) * p.roll * 0.6 - speedFrac * 0.02;
    this.writeBody();
  }

  private writeBody(): void {
    this.body.setTranslation({ x: this.x, y: WATER_LEVEL, z: this.z }, true);
    this.body.setRotation({ x: 0, y: Math.sin(this.h / 2), z: 0, w: Math.cos(this.h / 2) }, true);
  }

  dispose(): void {
    this.world.removeRigidBody(this.body);
  }
}

/** A drivable boat: kinematic integrator + visuals; same shape as Vehicle (see VehicleLike). */
export class Boat implements VehicleLike {
  readonly physics: BoatPhysics;
  readonly root = new THREE.Group();
  occupied = false;
  private readonly model: THREE.Object3D;
  private clock = 0;
  private lastSync = 0;

  constructor(
    world: RAPIER.World,
    readonly spec: VehicleSpec,
    position: { x: number; y?: number; z: number },
    heading: number,
    body: THREE.Object3D = createVehicleBody(spec),
  ) {
    this.physics = new BoatPhysics(world, spec, position, heading);
    this.model = body;
    this.root.add(body);
    this.sync();
  }

  get position(): THREE.Vector3 {
    const t = this.physics.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  get speedKmh(): number {
    return Math.abs(this.physics.forwardSpeed()) * 3.6;
  }

  distanceTo(p: THREE.Vector3): number {
    this.root.updateWorldMatrix(true, false);
    const l = this.root.worldToLocal(p.clone());
    const dx = Math.max(Math.abs(l.x) - (this.spec.half.x + 0.35), 0);
    const dz = Math.max(Math.abs(l.z) - this.spec.bodyLength / 2, 0);
    return Math.hypot(dx, dz);
  }

  /** Called before each physics sub-step. An empty boat drifts to a halt with the anchor down. */
  prePhysics(h: number): void {
    if (!this.occupied) this.physics.input = { throttle: 0, steer: 0, handbrake: true };
    this.physics.step(h);
  }

  sync(): void {
    const ph = this.physics;
    this.root.position.set(ph.x, WATER_LEVEL + ph.bobY, ph.z);
    this.root.rotation.set(ph.pitch, ph.h, ph.roll, 'YXZ');
    const anim = getAnimator(this.model);
    if (anim) {
      const now = typeof performance !== 'undefined' ? performance.now() / 1000 : this.clock;
      this.clock += Math.min(0.1, Math.max(0, now - this.lastSync));
      this.lastSync = now;
      anim(this.clock, ph.forwardSpeed(), { occupied: this.occupied, siren: false });
    }
  }

  dispose(): void {
    this.physics.dispose();
    this.root.removeFromParent();
  }
}
