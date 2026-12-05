import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { getAnimator } from './modelKit';
import { createWheelMesh } from './taxiModel';
import { createVehicleBody } from './vehicleModels';
import { VehiclePhysics } from './vehiclePhysics';
import type { VehicleLike } from './vehicleLike';
import type { VehicleSpec } from './vehicleSpecs';

/** A drivable vehicle: Rapier physics + Three.js visuals kept in sync. */
export class Vehicle implements VehicleLike {
  readonly physics: VehiclePhysics;
  readonly root = new THREE.Group();
  private readonly wheelPivots: THREE.Group[] = []; // steer (y) pivot
  private readonly wheelSpin: THREE.Group[] = []; // spin (x) inside the pivot
  occupied = false;
  /** Player can silence the siren of siren-equipped vehicles. */
  sirenEnabled = true;
  private readonly body: THREE.Object3D;
  private clock = 0;
  private lastSync = 0;

  constructor(
    world: RAPIER.World,
    readonly spec: VehicleSpec,
    position: { x: number; y: number; z: number },
    heading: number,
    body: THREE.Object3D = createVehicleBody(spec),
  ) {
    this.physics = new VehiclePhysics(world, spec, position, heading);
    this.body = body;
    this.root.add(body);
    for (let i = 0; i < spec.wheels.length; i++) {
      const pivot = new THREE.Group();
      const spin = createWheelMesh(spec.wheelRadius, spec.wheelWidth);
      pivot.add(spin);
      this.root.add(pivot);
      this.wheelPivots.push(pivot);
      this.wheelSpin.push(spin);
    }
    this.sync();
  }

  /** The body mesh group (without wheels), for damage visuals. */
  get bodyObject(): THREE.Object3D {
    return this.body;
  }

  get position(): THREE.Vector3 {
    const t = this.physics.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  /** True while a siren vehicle is driven with its siren on. */
  get sirenActive(): boolean {
    return !!this.spec.siren && this.occupied && this.sirenEnabled;
  }

  /** Frees physics and removes the visuals. */
  dispose(): void {
    this.physics.dispose();
    this.root.removeFromParent();
  }

  /** Ground-plane distance from a point to the vehicle's footprint (0 when inside it). */
  distanceTo(p: THREE.Vector3): number {
    this.root.updateWorldMatrix(true, false);
    const l = this.root.worldToLocal(p.clone());
    const dx = Math.max(Math.abs(l.x) - (this.spec.half.x + 0.35), 0);
    const dz = Math.max(Math.abs(l.z) - this.spec.bodyLength / 2, 0);
    return Math.hypot(dx, dz);
  }

  /** km/h, always positive. */
  get speedKmh(): number {
    return Math.abs(this.physics.forwardSpeed()) * 3.6;
  }

  /** Called before each physics sub-step. Parked cars hold the handbrake. */
  prePhysics(h: number): void {
    if (!this.occupied) this.physics.input = { throttle: 0, steer: 0, handbrake: true };
    this.physics.step(h);
  }

  /** Copies the physics state to the meshes. Call once per frame after stepping. */
  sync(): void {
    const anim = getAnimator(this.body);
    if (anim) {
      const now = typeof performance !== 'undefined' ? performance.now() / 1000 : this.clock;
      this.clock += Math.min(0.1, Math.max(0, now - this.lastSync));
      this.lastSync = now;
      anim(this.clock, this.physics.forwardSpeed(), {
        occupied: this.occupied,
        siren: this.sirenActive,
      });
    }
    const b = this.physics.body;
    const t = b.translation();
    const r = b.rotation();
    this.root.position.set(t.x, t.y, t.z);
    this.root.quaternion.set(r.x, r.y, r.z, r.w);

    const c = this.physics.controller;
    for (let i = 0; i < this.spec.wheels.length; i++) {
      const hard = c.wheelChassisConnectionPointCs(i);
      const len = c.wheelSuspensionLength(i) ?? this.spec.suspension.rest;
      if (!hard) continue;
      // Wheel centre = hard point moved down the suspension ray.
      this.wheelPivots[i]!.position.set(hard.x, hard.y - len, hard.z);
      this.wheelPivots[i]!.rotation.y = c.wheelSteering(i) ?? 0;
      this.wheelSpin[i]!.rotation.x = c.wheelRotation(i) ?? 0;
    }
  }
}
