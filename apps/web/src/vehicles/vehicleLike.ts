import type * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { DriveInput } from './driveModel';
import type { VehicleSpec } from './vehicleSpecs';

/** The physics facade PlaySession/Game use: implemented by VehiclePhysics and BoatPhysics. */
export interface VehiclePhysicsLike {
  input: DriveInput;
  readonly body: RAPIER.RigidBody;
  /** Signed speed along the forward axis (m/s). */
  forwardSpeed(): number;
  /** Heading angle: forward = (sin h, 0, cos h). */
  heading(): number;
  /** Unit vector of the body's up axis in world space. */
  up(): { x: number; y: number; z: number };
}

/** Anything the player can get into and drive: raycast road vehicles and boats. */
export interface VehicleLike {
  readonly root: THREE.Object3D;
  readonly spec: VehicleSpec;
  readonly physics: VehiclePhysicsLike;
  /** World position of the vehicle centre. */
  readonly position: THREE.Vector3;
  occupied: boolean;
  /** km/h, always positive. */
  readonly speedKmh: number;
  /** True while a siren-equipped vehicle (ambulance) has its siren on. */
  readonly sirenActive?: boolean;
  /** Called before each physics sub-step (h = sub-step length in seconds). */
  prePhysics(h: number): void;
  /** Copies the physics state to the meshes. Call once per frame after stepping. */
  sync(): void;
  /** Ground-plane distance from a point to the vehicle's footprint (0 when inside it). */
  distanceTo(p: THREE.Vector3): number;
  dispose(): void;
}
