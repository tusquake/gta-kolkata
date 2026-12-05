import * as THREE from 'three';
import { createTrafficVisual } from '../vehicles/vehicleModels';
import { TRUCK } from '../vehicles/vehicleSpecs';

const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

let signTexture: THREE.CanvasTexture | null = null;

/** Shared blue "BUS · বাস" plate texture (one per game). */
function plate(): THREE.CanvasTexture | null {
  if (signTexture) return signTexture;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#1b5fa8';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ffffff';
  g.font = 'bold 26px sans-serif';
  g.textAlign = 'center';
  g.fillText('BUS', 64, 28);
  g.font = 'bold 20px sans-serif';
  g.fillText('বাস', 64, 54);
  signTexture = new THREE.CanvasTexture(c);
  return signTexture;
}

/** A bus shelter (roof, back panel, bench) with a stop pole and sign. Faces +z before rotation. */
export function buildBusStop(): THREE.Group {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 1.7), std(0x1b5fa8)), 0, 2.6, 0);
  add(
    new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.2, 0.08),
      std(0xcfd8dc, { transparent: true, opacity: 0.5 }),
    ),
    0,
    1.45,
    -0.78,
  );
  for (const x of [-2, 2])
    add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), std(0x30343a)), x, 1.25, -0.78);
  add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.5), std(0x6b4a2b)), 0, 0.5, -0.45);
  // Stop pole with the sign plate, set out towards the carriageway.
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), std(0x30343a)), 2.9, 1.7, 0.7);
  const tex = plate();
  add(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.5, 0.06),
      tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }) : std(0x1b5fa8),
    ),
    2.9,
    3.2,
    0.7,
  );
  return g;
}

/** Orange tow truck (reuses the traffic truck model, no physics body). */
export function buildTowTruck(): { root: THREE.Group; roll(d: number): void } {
  const v = createTrafficVisual({ ...TRUCK, paint: 0xe8761a });
  // Flashing amber beacon on the cab roof.
  const beacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0xffa000, emissiveIntensity: 1.2 }),
  );
  beacon.position.set(0, 2.2, 2.4);
  v.root.add(beacon);
  return v;
}
