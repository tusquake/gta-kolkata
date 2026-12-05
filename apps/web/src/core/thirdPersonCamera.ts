import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/physicsWorld';
import {
  BASE_FOV,
  cinematicPose,
  cockpitPose,
  loadCameraMode,
  type CameraMode,
} from './cameraModes';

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
  /** Driving view: chase (default), cockpit or cinematic (Backslash cycles; persisted). */
  mode: CameraMode = loadCameraMode();
  /** True while something else owns the lens (photo mode): the field of view is left alone. */
  suspendModes = false;
  private modeTime = 0;
  private fovScripted = false;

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
    follow: {
      heading: number;
      speed: number;
      /** Vehicle body centre and where the driver's eyes are (cockpit / cinematic views). */
      body?: { x: number; y: number; z: number };
      eye?: { fwd: number; up: number };
    } | null,
    physics: PhysicsWorld,
    exclude?: RAPIER.RigidBody,
  ): void {
    this.idle += dt;
    if (follow?.body && this.mode !== 'chase' && !this.suspendModes) {
      this.updateScripted(dt, follow as ScriptedFollow);
      return;
    }
    this.modeTime = 0;
    if (this.fovScripted) this.setFov(BASE_FOV);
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

  /** Cockpit and cinematic views: a pose from pure maths, applied to the camera. */
  private updateScripted(dt: number, f: ScriptedFollow): void {
    this.modeTime += dt;
    const pose =
      this.mode === 'cockpit'
        ? cockpitPose(f.body, f.heading, f.eye ?? { fwd: 0.2, up: 1 }, f.speed)
        : cinematicPose(f.body, f.heading, f.speed, this.modeTime);
    const desired = new THREE.Vector3(pose.px, pose.py, pose.pz);
    if (this.mode === 'cockpit' || !this.initialised) this.pos.copy(desired);
    else this.pos.lerp(desired, Math.min(1, 5 * dt));
    this.initialised = true;
    this.yaw = f.heading + Math.PI; // keep the minimap / on-foot hand-over sensible
    this.camera.position.copy(this.pos);
    this.camera.lookAt(pose.lx, pose.ly, pose.lz);
    this.setFov(pose.fov, true);
  }

  private setFov(fov: number, scripted = false): void {
    this.fovScripted = scripted;
    if (Math.abs(this.camera.fov - fov) < 0.05) return;
    this.camera.fov += (fov - this.camera.fov) * (scripted ? 0.12 : 1);
    if (!scripted) this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }
}

interface ScriptedFollow {
  heading: number;
  speed: number;
  body: { x: number; y: number; z: number };
  eye?: { fwd: number; up: number };
}
