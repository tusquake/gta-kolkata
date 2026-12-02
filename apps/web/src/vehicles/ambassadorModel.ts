import * as THREE from 'three';
import { addBlob, addCylinder, adder, mat } from './modelKit';
import { groundOffset, type VehicleSpec } from './vehicleSpecs';

/**
 * Private Ambassador-style car (not the yellow taxi): rounded bonnet, boot and roof built from
 * squashed spheres and cylinders, cream body with a blue roof and belt line, whitewall look.
 * Origin = chassis origin, +z = front.
 */
export function createAmbassadorBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ambassador-body';
  const g = groundOffset(spec);
  const add = adder(group, g);
  const cream = new THREE.MeshPhysicalMaterial({
    color: spec.paint,
    metalness: 0.2,
    roughness: 0.35,
    clearcoat: 0.7,
  });
  const blue = new THREE.MeshPhysicalMaterial({
    color: 0x1f4f9a,
    metalness: 0.25,
    roughness: 0.35,
    clearcoat: 0.7,
  });
  const glass = mat(0x1b2630, 0.1, 0.8);
  const chrome = mat(0xcfd3d6, 0.25, 1);

  add(cream, 1.7, 0.48, 3.6, 0, 0.58, 0); // main tub
  // Rounded corners: horizontal cylinders along the flanks and blobs at nose and tail.
  for (const x of [-0.85, 0.85]) addCylinder(group, g, cream, 0.24, 3.6, 'z', x, 0.58, 0, 16);
  addBlob(group, g, cream, 0.85, 0.26, 0.75, 0, 0.78, 1.6); // bonnet dome
  addBlob(group, g, cream, 0.85, 0.26, 0.6, 0, 0.78, -1.62); // boot dome
  addBlob(group, g, cream, 0.86, 0.26, 0.35, 0, 0.6, 2.0); // nose
  addBlob(group, g, cream, 0.86, 0.26, 0.3, 0, 0.6, -2.0); // tail
  add(cream, 1.5, 0.55, 1.9, 0, 1.15, -0.15); // cabin
  add(glass, 1.52, 0.36, 1.65, 0, 1.18, -0.15);
  add(glass, 1.3, 0.36, 1.98, 0, 1.18, -0.15);
  // Domed roof: half-cylinder along z, blue.
  const roof = addCylinder(group, g, blue, 0.75, 1.95, 'z', 0, 1.4, -0.15, 20);
  roof.scale.set(1, 0.32, 1);
  add(blue, 1.74, 0.06, 3.65, 0, 0.82, 0).scale.set(1, 0.5, 1); // blue belt line
  // Front: chrome grille with bars, round headlamps, bumpers with overriders.
  add(chrome, 0.8, 0.22, 0.06, 0, 0.66, 2.22);
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) add(mat(0x333333), 0.02, 0.2, 0.08, x, 0.66, 2.24);
  for (const x of [-0.62, 0.62]) {
    const lamp = addCylinder(
      group,
      g,
      mat(0xfff1c4, 0.3, 0, 0xffe9a8),
      0.13,
      0.1,
      'z',
      x,
      0.74,
      2.2,
    );
    lamp.castShadow = false;
    addCylinder(group, g, chrome, 0.15, 0.04, 'z', x, 0.74, 2.17);
    add(mat(0xaa1111, 0.5, 0, 0x880000), 0.26, 0.14, 0.08, x, 0.74, -2.14);
  }
  add(chrome, 1.8, 0.1, 0.14, 0, 0.4, 2.2);
  add(chrome, 1.8, 0.1, 0.14, 0, 0.4, -2.2);
  for (const x of [-0.5, 0.5]) {
    add(chrome, 0.06, 0.16, 0.1, x, 0.4, 2.28);
    add(chrome, 0.06, 0.16, 0.1, x, 0.4, -2.28);
  }
  // Hood ornament and a little flag mount.
  add(chrome, 0.05, 0.1, 0.14, 0, 0.98, 2.0);
  const wing = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), chrome);
  wing.rotation.x = Math.PI / 2;
  wing.position.set(0, g + 1.0, 2.08);
  group.add(wing);
  return group;
}
