import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/physicsWorld';

/** How far (to the vehicle's footprint, not its centre) the player can reach to get in. */
export const INTERACT_RANGE = 6;

/** Anything the player can climb into. */
export interface Enterable {
  distanceTo(p: THREE.Vector3): number;
}

/** Nearest enterable thing within `range` metres of the player (footprint distance), or null. */
export function nearestEnterable<T extends Enterable>(
  items: readonly T[],
  player: THREE.Vector3,
  range = INTERACT_RANGE,
): T | null {
  let best: T | null = null;
  let bestD = range;
  for (const it of items) {
    const d = it.distanceTo(player);
    if (d <= bestD) {
      best = it;
      bestD = d;
    }
  }
  return best;
}

/** The parts of a vehicle needed to work out where the driver can step out. */
export interface ExitVehicle {
  position: THREE.Vector3;
  root: { quaternion: THREE.Quaternion };
  spec: { half: { x: number }; bodyLength: number };
  physics: { body: RAPER_BODY };
}
type RAPER_BODY = RAPIER.RigidBody;

/**
 * Picks a collision-free place beside the door: the driver's side first (right-hand drive, local -x),
 * then the other side, then behind, then in front, and finally on top of the vehicle.
 */
export function chooseExitSpot(physics: PhysicsWorld, v: ExitVehicle): THREE.Vector3 {
  const q = v.root.quaternion;
  const origin = v.position;
  origin.y += 0.6;
  const side = v.spec.half.x + 1.5;
  const end = v.spec.bodyLength / 2 + 1.4;
  const tries: [THREE.Vector3, number][] = [
    [new THREE.Vector3(-1, 0, 0), side],
    [new THREE.Vector3(1, 0, 0), side],
    [new THREE.Vector3(0, 0, -1), end],
    [new THREE.Vector3(0, 0, 1), end],
  ];
  for (const [local, dist] of tries) {
    const dir = local.clone().applyQuaternion(q).setY(0).normalize();
    if (physics.castRay(origin, dir, dist + 0.5, v.physics.body) === null) {
      return origin.clone().addScaledVector(dir, dist);
    }
  }
  // Boxed in on every side: hop out on top of the vehicle.
  return origin.clone().add(new THREE.Vector3(0, 2.4, 0));
}
