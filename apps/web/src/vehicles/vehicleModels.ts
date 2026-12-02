import * as THREE from 'three';
import { createAmbassadorBody } from './ambassadorModel';
import { createBoatBody } from './boatModels';
import {
  createAmbulanceBody,
  createBicycleBody,
  createCycleRickshawBody,
  createCycleVanBody,
  createMinibusBody,
  createScooterBody,
  createVictoriaBody,
} from './indianModels';
import { adder, mat } from './modelKit';
import { createTaxiBody, createWheelMesh } from './taxiModel';
import { groundOffset, type VehicleSpec } from './vehicleSpecs';

/** Blue-and-white city bus with a big window band and a destination board. */
export function createBusBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const blue = mat(spec.paint, 0.5, 0.2);
  const white = mat(0xf4f4ef, 0.6);
  const glass = mat(0x1b2630, 0.1, 0.8);
  add(blue, 2.5, 0.9, 10, 0, 0.85, 0);
  add(white, 2.5, 1.5, 10, 0, 2.05, 0);
  add(glass, 2.54, 0.9, 9, 0, 2.15, -0.2);
  add(glass, 2.2, 1.0, 10.04, 0, 2.15, 0);
  add(white, 2.4, 0.1, 9.8, 0, 2.85, 0);
  add(mat(0x111111, 0.8, 0, 0xffb300), 1.6, 0.35, 0.06, 0, 2.7, 5.02); // destination board
  add(mat(0xcfd3d6, 1, 0.25), 2.55, 0.2, 0.15, 0, 0.55, 5.05);
  add(mat(0xcfd3d6, 1, 0.25), 2.55, 0.2, 0.15, 0, 0.55, -5.05);
  for (const x of [-0.9, 0.9]) {
    add(mat(0xfff1c4, 0.4, 0, 0xffe9a8), 0.4, 0.3, 0.08, x, 0.95, 5.03);
    add(mat(0xaa1111, 0.5, 0, 0x880000), 0.3, 0.3, 0.08, x, 0.95, -5.03);
  }
  return group;
}

/** Green-and-yellow three-wheeled auto-rickshaw. */
export function createAutoBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const green = mat(spec.paint, 0.5, 0.2);
  const yellow = mat(0xf2b705, 0.5, 0.2);
  const black = mat(0x1a1a1a, 0.9);
  add(yellow, 1.2, 0.5, 2.5, 0, 0.55, 0); // floor/body
  add(green, 1.15, 0.12, 0.9, 0, 0.95, 0.85); // bonnet
  add(yellow, 0.3, 0.95, 0.35, 0, 1.0, 1.1); // front fairing
  add(black, 1.1, 0.12, 1.6, 0, 1.7, -0.45); // soft canopy
  add(green, 1.2, 0.08, 1.7, 0, 1.78, -0.45);
  for (const x of [-0.58, 0.58]) add(black, 0.06, 1.0, 0.08, x, 1.25, 0.35); // canopy posts
  add(mat(0x6b3b1a, 0.9), 1.0, 0.3, 0.7, 0, 0.85, -0.7); // seat
  add(mat(0xfff1c4, 0.4, 0, 0xffe9a8), 0.3, 0.25, 0.1, 0, 0.85, 1.25); // headlight
  return group;
}

/** Hand-pulled style rickshaw: cart with a folding hood, shafts and a puller figure ahead. */
export function createRickshawBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const red = mat(spec.paint, 0.6);
  const black = mat(0x1a1a1a, 0.9);
  const wood = mat(0x7a4a2a, 0.9);
  add(red, 1.0, 0.45, 1.5, 0, 0.65, -0.1); // seat box
  add(mat(0xe8d9a0, 0.9), 0.85, 0.3, 0.9, 0, 0.95, -0.2); // cushion
  const hood = add(black, 1.0, 0.08, 1.3, 0, 1.55, -0.25); // folding hood
  hood.rotation.x = 0.25;
  add(black, 0.06, 0.8, 0.06, 0.45, 1.15, 0.35);
  add(black, 0.06, 0.8, 0.06, -0.45, 1.15, 0.35);
  for (const x of [-0.35, 0.35]) add(wood, 0.06, 0.06, 1.7, x, 0.55, 1.3); // shafts
  // The puller (simple figure between the shafts).
  const skin = mat(0xb87c52, 0.8);
  add(mat(0xeeeeee, 0.9), 0.4, 0.7, 0.25, 0, 1.15, 2.0);
  add(skin, 0.22, 0.22, 0.22, 0, 1.65, 2.0);
  add(mat(0x4a3b2a, 0.9), 0.3, 0.8, 0.2, 0, 0.45, 2.0);
  return group;
}

/** Battery e-rickshaw: boxy body, bench seat and a flat canopy. */
export function createTotoBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const paint = mat(spec.paint, 0.5, 0.2);
  const glass = mat(0x1b2630, 0.1, 0.8);
  add(paint, 1.4, 0.5, 2.7, 0, 0.55, 0); // body
  add(paint, 1.2, 0.9, 0.6, 0, 1.2, 1.0); // dash and windscreen frame
  add(glass, 1.1, 0.6, 0.06, 0, 1.4, 1.32); // windscreen
  add(mat(0x6b3b1a, 0.9), 1.2, 0.3, 0.9, 0, 0.95, -0.55); // bench seat
  add(mat(0x1a1a1a, 0.9), 1.5, 0.08, 2.1, 0, 2.05, -0.2); // canopy
  add(paint, 1.5, 0.05, 2.1, 0, 2.12, -0.2);
  for (const x of [-0.65, 0.65]) {
    add(mat(0x1a1a1a), 0.06, 1.1, 0.06, x, 1.5, 0.75);
    add(mat(0x1a1a1a), 0.06, 1.1, 0.06, x, 1.5, -1.2);
  }
  add(mat(0xfff1c4, 0.4, 0, 0xffe9a8), 0.3, 0.2, 0.08, 0, 0.8, 1.38);
  return group;
}

/** Motorbike with a rider (a simple figure leaning forward). */
export function createBikeBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const paint = mat(spec.paint, 0.4, 0.4);
  const dark = mat(0x1a1a1a, 0.7, 0.3);
  add(dark, 0.3, 0.35, 0.9, 0, 0.5, 0); // engine block
  add(paint, 0.32, 0.28, 0.55, 0, 0.82, 0.25); // tank
  add(mat(0x222222, 0.9), 0.3, 0.12, 0.6, 0, 0.82, -0.35); // seat
  add(dark, 0.06, 0.6, 0.06, 0, 0.62, 0.72).rotation.x = -0.3; // front fork
  add(dark, 0.7, 0.05, 0.05, 0, 1.0, 0.62); // handlebar
  add(mat(0xfff1c4, 0.4, 0, 0xffe9a8), 0.2, 0.2, 0.15, 0, 0.9, 0.82); // headlight
  add(mat(0xaa1111, 0.5, 0, 0x880000), 0.16, 0.08, 0.06, 0, 0.8, -0.72); // tail light
  // Rider.
  add(mat(0x2f8f9d, 0.85), 0.36, 0.6, 0.22, 0, 1.35, -0.2).rotation.x = 0.25;
  add(mat(0xb87c52, 0.8), 0.2, 0.2, 0.2, 0, 1.78, -0.02);
  add(mat(0xe0e0e0, 0.4), 0.26, 0.16, 0.26, 0, 1.9, -0.02); // helmet
  return group;
}

/** Painted cargo truck: bright cab, closed cargo box with decorative bands. */
export function createTruckBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, groundOffset(spec));
  const cab = mat(spec.paint, 0.5, 0.2);
  const box = mat(0x1565c0, 0.6);
  const glass = mat(0x1b2630, 0.1, 0.8);
  add(mat(0x2a2a2a, 0.8), 2.4, 0.4, 8.6, 0, 0.55, -0.2); // chassis
  add(cab, 2.5, 1.7, 2.2, 0, 1.6, 3.1); // cab
  add(glass, 2.3, 0.7, 0.06, 0, 2.0, 4.22); // windscreen
  add(cab, 2.5, 0.2, 2.3, 0, 2.55, 3.1); // roof
  add(box, 2.6, 2.7, 6.0, 0, 2.15, -1.5); // cargo box
  for (const [color, y] of [
    [0xe53935, 1.2],
    [0xfdd835, 1.6],
    [0x43a047, 2.0],
  ] as const) {
    add(mat(color, 0.6), 2.64, 0.18, 6.04, 0, y, -1.5); // painted bands
  }
  add(mat(0xcfd3d6, 1, 0.3), 2.6, 0.25, 0.2, 0, 0.55, 4.3); // front bumper
  for (const x of [-0.9, 0.9]) add(mat(0xfff1c4, 0.4, 0, 0xffe9a8), 0.4, 0.3, 0.08, x, 1.1, 4.22);
  return group;
}

/** Procedural body for any known vehicle id (a GLB, when present, replaces it). */
export function createVehicleBody(spec: VehicleSpec): THREE.Object3D {
  switch (spec.id) {
    case 'bus':
      return createBusBody(spec);
    case 'auto':
      return createAutoBody(spec);
    case 'rickshaw':
      return createRickshawBody(spec);
    case 'toto':
      return createTotoBody(spec);
    case 'bike':
      return createBikeBody(spec);
    case 'truck':
      return createTruckBody(spec);
    case 'scooter':
      return createScooterBody(spec);
    case 'bicycle':
      return createBicycleBody(spec);
    case 'cycle-rickshaw':
      return createCycleRickshawBody(spec);
    case 'cycle-van':
      return createCycleVanBody(spec);
    case 'minibus':
      return createMinibusBody(spec);
    case 'ambassador':
      return createAmbassadorBody(spec);
    case 'ambulance':
      return createAmbulanceBody(spec);
    case 'victoria':
      return createVictoriaBody(spec);
    case 'nouka':
    case 'ferry':
      return createBoatBody(spec);
    default:
      return createTaxiBody(spec);
  }
}

/** Non-physics visual for NPC traffic: body plus freely spinning wheels. */
export function createTrafficVisual(spec: VehicleSpec): {
  root: THREE.Group;
  /** Call with metres travelled to roll the wheels. */
  roll(distance: number): void;
} {
  const root = new THREE.Group();
  root.add(createVehicleBody(spec));
  const wheels: THREE.Object3D[] = [];
  for (const w of spec.wheels) {
    const wheel = createWheelMesh(spec.wheelRadius, spec.wheelWidth);
    wheel.position.set(w.x, spec.wheelY - spec.suspension.rest * 0.7, w.z);
    root.add(wheel);
    wheels.push(wheel);
  }
  return {
    root,
    roll: (d) => wheels.forEach((w) => (w.rotation.x = d / spec.wheelRadius)),
  };
}
