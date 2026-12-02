import type RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import { Boat } from './boat';
import { Vehicle } from './vehicle';
import type { VehicleLike } from './vehicleLike';
import type { VehicleSpec } from './vehicleSpecs';

/** Builds a Vehicle (raycast road vehicle) or a Boat depending on `spec.category`. */
export function createVehicle(
  world: RAPIER.World,
  spec: VehicleSpec,
  position: { x: number; y: number; z: number },
  heading: number,
  body?: THREE.Object3D,
): VehicleLike {
  return spec.category === 'boat'
    ? new Boat(world, spec, position, heading, body)
    : new Vehicle(world, spec, position, heading, body);
}
