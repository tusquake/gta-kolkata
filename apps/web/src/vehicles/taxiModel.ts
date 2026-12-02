import * as THREE from 'three';
import { groundOffset, type VehicleSpec } from './vehicleSpecs';

/**
 * Procedural low-poly Ambassador-style taxi body (no wheels). Origin = chassis origin,
 * +z = front. Real GLB models replace this via core/assetLoader.ts.
 */
export function createTaxiBody(spec: VehicleSpec): THREE.Group {
  const g = groundOffset(spec); // y of the road surface in body space
  const paint = new THREE.MeshPhysicalMaterial({
    color: spec.paint,
    metalness: 0.25,
    roughness: 0.4,
    clearcoat: 0.6,
    clearcoatRoughness: 0.3,
  });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2630, metalness: 0.8, roughness: 0.1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, metalness: 1, roughness: 0.25 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  const head = new THREE.MeshStandardMaterial({
    color: 0xfff1c4,
    emissive: 0xffe9a8,
    emissiveIntensity: 0.6,
  });
  const tail = new THREE.MeshStandardMaterial({
    color: 0xaa1111,
    emissive: 0x880000,
    emissiveIntensity: 0.5,
  });

  const group = new THREE.Group();
  group.name = 'taxi-body';
  /** Adds a box given its size and its centre (z forward, y measured up from the road). */
  const add = (
    m: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, g + y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  add(paint, 1.7, 0.5, 4.3, 0, 0.58, 0); // main body
  add(paint, 1.55, 0.12, 1.15, 0, 0.88, 1.5); // bonnet
  add(paint, 1.55, 0.12, 0.8, 0, 0.88, -1.75); // boot lid
  add(paint, 1.5, 0.62, 2.0, 0, 1.2, -0.15); // cabin
  add(paint, 1.42, 0.06, 1.9, 0, 1.54, -0.15); // roof
  // Windows: slightly proud of the cabin walls.
  add(glass, 1.52, 0.38, 1.7, 0, 1.22, -0.15); // side glass band
  add(glass, 1.3, 0.38, 2.04, 0, 1.22, -0.15); // front/back glass band
  add(black, 1.2, 0.12, 0.3, 0, 1.63, -0.15); // roof sign box
  // Black-and-yellow luggage rack on the roof: rails and slats.
  const rackYellow = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.6 });
  for (const x of [-0.62, 0.62]) add(black, 0.04, 0.1, 1.7, x, 1.62, -0.15); // side rails
  for (const z of [-0.9, -0.5, -0.1, 0.3, 0.6]) add(black, 1.28, 0.03, 0.05, 0, 1.6, z); // slats
  for (const z of [-0.9, 0.6]) add(rackYellow, 1.3, 0.08, 0.05, 0, 1.68, z); // end bars
  add(chrome, 1.76, 0.12, 0.14, 0, 0.42, 2.18); // front bumper
  add(chrome, 1.76, 0.12, 0.14, 0, 0.42, -2.18); // rear bumper
  add(chrome, 0.9, 0.16, 0.05, 0, 0.62, 2.16); // grille
  for (const x of [-0.6, 0.6]) {
    add(head, 0.3, 0.2, 0.08, x, 0.68, 2.14); // headlights
    add(tail, 0.28, 0.14, 0.08, x, 0.68, -2.14); // taillights
  }
  return group;
}

/** One procedural wheel (tyre + hub) with its axle along x. */
export function createWheelMesh(radius: number, width = 0.22): THREE.Group {
  const wheel = new THREE.Group();
  const tyre = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 20).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),
  );
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 12).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.9, roughness: 0.3 }),
  );
  // A dark spoke so rotation is visible.
  const spoke = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, radius * 1.0, radius * 0.18),
    new THREE.MeshStandardMaterial({ color: 0x333333 }),
  );
  for (const m of [tyre, hub, spoke]) m.castShadow = true;
  wheel.add(tyre, hub, spoke);
  return wheel;
}
