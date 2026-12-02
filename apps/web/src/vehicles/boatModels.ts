import * as THREE from 'three';
import { addCylinder, adder, mat, setAnimator } from './modelKit';
import type { VehicleSpec } from './vehicleSpecs';

/** Nouka: a curved country boat with a woven canopy, a boatman and a long oar. Waterline y = 0. */
export function createNoukaBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, 0);
  const hull = mat(spec.paint, 0.7);
  const tar = mat(0x2b1d14, 0.9);
  const straw = mat(0xc8a45a, 0.95);
  const yellow = mat(0xfdd835, 0.6);
  add(tar, 1.1, 0.14, 3.6, 0, -0.1, 0); // keel plank
  // Planked sides, flaring and then sweeping up at bow and stern.
  for (const s of [-1, 1]) {
    add(hull, 0.08, 0.5, 3.6, s * 0.62, 0.15, 0).rotation.z = s * -0.12;
    const bow = add(hull, 0.08, 0.5, 1.4, s * 0.48, 0.32, 2.35);
    bow.rotation.set(-0.35, s * 0.35, 0);
    const stern = add(hull, 0.08, 0.5, 1.2, s * 0.5, 0.3, -2.3);
    stern.rotation.set(0.35, s * -0.3, 0);
    add(yellow, 0.1, 0.07, 3.7, s * 0.66, 0.4, 0); // painted gunwale
  }
  add(hull, 0.9, 0.5, 0.1, 0, 0.5, 3.0).rotation.x = -0.5; // raised prow
  add(yellow, 0.2, 0.2, 0.2, 0, 0.85, 3.15); // prow knob
  add(hull, 0.9, 0.45, 0.1, 0, 0.45, -2.85).rotation.x = 0.5; // raised stern
  // Woven canopy (chhoi): half-cylinder amidships on bamboo hoops.
  const roof = addCylinder(group, 0, straw, 0.7, 1.9, 'z', 0, 0.45, -0.7, 16);
  roof.scale.set(1, 0.9, 1);
  for (const z of [-1.4, -0.7, 0]) {
    for (const x of [-0.6, 0.6]) add(mat(0x6d4c41, 0.9), 0.05, 0.7, 0.05, x, 0.5, z);
  }
  // Boatman standing at the stern with a pole.
  add(mat(0xeeeeee, 0.9), 0.3, 0.55, 0.2, 0, 0.8, -2.0);
  add(mat(0xb87c52, 0.8), 0.2, 0.2, 0.2, 0, 1.25, -2.0);
  add(mat(0xe53935, 0.8), 0.26, 0.1, 0.26, 0, 1.4, -2.0); // gamchha headcloth
  add(mat(0x6d4c41, 0.9), 0.05, 0.05, 3.4, 0.35, 0.9, -1.2).rotation.x = 0.25; // oar
  add(mat(0xe53935, 0.7), 0.03, 0.25, 0.4, 0, 1.0, 3.1); // little flag
  return group;
}

/** Hooghly ferry: white two-deck passenger boat with a red hull, blue stripe and a funnel. */
export function createFerryBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const add = adder(group, 0);
  const white = mat(spec.paint, 0.5, 0.1);
  const red = mat(0xc62828, 0.6);
  const blue = mat(0x1565c0, 0.5);
  const glass = mat(0x1b2630, 0.1, 0.8);
  const dark = mat(0x222222, 0.8);
  add(red, 4.6, 1.3, 13.6, 0, 0.05, -1.0); // hull
  add(red, 3.2, 1.3, 3.2, 0, 0.05, 5.8).rotation.y = Math.PI / 4; // pointed bow
  add(white, 4.7, 0.18, 13.6, 0, 0.78, -1.0); // main deck edge
  add(blue, 4.72, 0.3, 13.6, 0, 0.45, -1.0); // blue stripe
  add(white, 4.2, 1.5, 9.5, 0, 1.7, -1.2); // lower cabin
  add(glass, 4.24, 0.7, 8.8, 0, 1.8, -1.2);
  add(glass, 3.9, 0.7, 9.54, 0, 1.8, -1.2);
  add(white, 4.4, 0.15, 9.8, 0, 2.5, -1.2); // upper deck floor
  add(white, 3.4, 1.2, 5.5, 0, 3.15, -2.2); // wheelhouse block
  add(glass, 3.44, 0.6, 4.8, 0, 3.2, -2.2);
  add(glass, 3.0, 0.6, 5.54, 0, 3.2, -2.2);
  add(blue, 3.6, 0.12, 5.7, 0, 3.8, -2.2); // roof
  add(dark, 1.4, 0.5, 1.4, 0, 4.15, -3.2); // funnel base
  const funnel = addCylinder(group, 0, red, 0.55, 1.4, 'y', 0, 4.4, -3.2, 14);
  funnel.castShadow = true;
  addCylinder(group, 0, dark, 0.57, 0.3, 'y', 0, 5.2, -3.2, 14);
  // Railings around the upper deck and a flagpole.
  for (const x of [-2.15, 2.15]) add(mat(0xcfd3d6, 0.6, 0.5), 0.05, 0.6, 9.6, x, 2.9, -1.2);
  add(mat(0xcfd3d6, 0.6, 0.5), 4.3, 0.6, 0.05, 0, 2.9, 3.6);
  add(mat(0x6d4c41, 0.9), 0.08, 1.8, 0.08, 0, 4.7, 3.0);
  const flag = add(mat(0xff9933, 0.7), 0.03, 0.4, 0.6, 0, 5.4, 3.3);
  // Bright bow lamp.
  add(mat(0xfff1c4, 0.3, 0, 0xffe9a8), 0.4, 0.4, 0.2, 0, 2.2, 7.0);
  setAnimator(group, (t) => {
    flag.rotation.y = Math.sin(t * 3) * 0.25;
  });
  return group;
}

export function createBoatBody(spec: VehicleSpec): THREE.Group {
  return spec.id === 'ferry' ? createFerryBody(spec) : createNoukaBody(spec);
}
