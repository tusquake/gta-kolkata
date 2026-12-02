import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/physicsWorld';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Orbit camera. `yaw` is the direction from the target to the camera, so the view looks along
 * -(sin yaw, cos yaw). Mouse look adjusts it; when driving it eases back behind the car.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.25; // radians above the horizon
  private idle = 10; // seconds since the last mouse movement
  private distance = 5;
  private readonly pos = new THREE.Vector3();
  private initialised = false;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** View direction on the ground plane (unit). */
  forward(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  /** Camera-right on the ground plane (unit). */
  right(): THREE.Vector3 {
    const f = this.forward();
    return new THREE.Vector3(-f.z, 0, f.x);
  }

  look(dx: number, dy: number): void {
    if (dx !== 0 || dy !== 0) this.idle = 0;
    this.yaw -= dx * 0.0025;
    this.pitch = clamp(this.pitch + dy * 0.0025, -0.15, 1.25);
  }

  /**
   * @param target point to look at (eye height already included)
   * @param follow vehicle heading while driving (camera drifts behind it), else null
   * @param exclude body the camera ray ignores (the thing we're following)
   */
  update(
    dt: number,
    target: THREE.Vector3,
    follow: { heading: number; speed: number } | null,
    physics: PhysicsWorld,
    exclude?: RAPIER.RigidBody,
  ): void {
    this.idle += dt;
    const wantDist = follow ? 8.5 : 4.6;
    this.distance += (wantDist - this.distance) * Math.min(1, 4 * dt);

    if (follow && this.idle > 1.2 && follow.speed > 1) {
      const behind = follow.heading + Math.PI;
      let d = behind - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, 1.8 * dt);
    }

    const cp = Math.cos(this.pitch);
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * cp,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * cp,
    );

    // Pull the camera in if a wall is between it and the target.
    let dist = this.distance;
    const hit = physics.castRay(target, dir, this.distance + 0.4, exclude);
    if (hit !== null) dist = Math.max(1.2, Math.min(dist, hit - 0.4));

    const desired = target.clone().addScaledVector(dir, dist);
    if (!this.initialised) {
      this.pos.copy(desired);
      this.initialised = true;
    } else {
      // Smooth, but snap straight in when a wall forces the camera closer.
      const k = hit !== null ? 1 : Math.min(1, 14 * dt);
      this.pos.lerp(desired, k);
    }
    this.camera.position.copy(this.pos);
    this.camera.lookAt(target);
  }
}
