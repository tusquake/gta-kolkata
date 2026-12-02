import * as THREE from 'three';
import { BED_LEVEL, BRIDGE_DECK } from './constants';

/**
 * Howrah Bridge: a steel cantilever truss (scaled ~1/6). Two towers on the river banks,
 * cantilever arms reaching in from each tower, and a suspended central span, plus anchor
 * arms back to the approach ramps. The deck road itself is a ribbon in roadData.
 */
const ANCHOR_X = 56; // where the anchor arms meet the deck
const TOWER_X = 38; // tower centre lines (river edge)
const TIP_X = 14; // cantilever tips; the suspended span lies between +-TIP_X
const TRUSS_Z = 7; // truss centre lines either side of the deck
const BOTTOM = BRIDGE_DECK - 1;
const TOWER_TOP = BRIDGE_DECK + 15;

type Member = [ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number];

/** Height of the top chord at span position x (symmetric about x = 0). */
export function topChordY(x: number): number {
  const a = Math.abs(x);
  const mid = BRIDGE_DECK + 8;
  if (a <= TIP_X) return mid; // suspended span: flat
  if (a <= TOWER_X) {
    const t = (a - TIP_X) / (TOWER_X - TIP_X);
    return mid + (TOWER_TOP - mid) * Math.pow(t, 1.6); // cantilever arm curving up
  }
  const t = (a - TOWER_X) / (ANCHOR_X - TOWER_X);
  return TOWER_TOP - (TOWER_TOP - BRIDGE_DECK - 1) * t; // anchor arm sloping down
}

/** Lists every steel member (chords, verticals, diagonals, cross-bracing). */
export function buildMembers(): Member[] {
  const members: Member[] = [];
  const xs: number[] = [];
  for (let x = -ANCHOR_X; x <= ANCHOR_X; x += 2) xs.push(x);

  for (const z of [-TRUSS_Z, TRUSS_Z]) {
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]!;
      const top = topChordY(x);
      const isTower = Math.abs(x) === TOWER_X;
      members.push([x, BOTTOM, z, x, top, z, isTower ? 1.1 : 0.28]); // vertical / tower leg

      const nx = xs[i + 1];
      if (nx === undefined) continue;
      const ntop = topChordY(nx);
      members.push([x, top, z, nx, ntop, z, 0.55]); // top chord
      members.push([x, BOTTOM, z, nx, BOTTOM, z, 0.5]); // bottom chord
      members.push(
        i % 2 === 0 ? [x, BOTTOM, z, nx, ntop, z, 0.22] : [x, top, z, nx, BOTTOM, z, 0.22], // alternating diagonals
      );
    }
  }
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]!;
    members.push([x, BOTTOM, -TRUSS_Z, x, BOTTOM, TRUSS_Z, 0.3]); // deck girders
    if (i % 2 === 0) members.push([x, topChordY(x), -TRUSS_Z, x, topChordY(x), TRUSS_Z, 0.25]);
  }
  for (const x of [-TOWER_X, TOWER_X]) {
    // Portal bracing high on each tower.
    members.push([x, TOWER_TOP - 4, -TRUSS_Z, x, TOWER_TOP - 4, TRUSS_Z, 0.5]);
  }
  return members;
}

export function createBridge(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'howrah-bridge';

  const steel = new THREE.MeshStandardMaterial({
    color: 0x9aa0a6,
    metalness: 0.65,
    roughness: 0.45,
  });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x777770, roughness: 0.95 });

  // All steel members in one InstancedMesh (one draw call).
  const members = buildMembers();
  const steelMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, members.length);
  const dummy = new THREE.Object3D();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  members.forEach(([ax, ay, az, bx, by, bz, t], i) => {
    a.set(ax, ay, az);
    b.set(bx, by, bz);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.lookAt(b); // +z axis runs along the member
    dummy.scale.set(t, t, a.distanceTo(b));
    dummy.updateMatrix();
    steelMesh.setMatrixAt(i, dummy.matrix);
  });
  steelMesh.castShadow = true;
  steelMesh.receiveShadow = true;
  group.add(steelMesh);

  // Deck slab between the anchor points.
  const deck = new THREE.Mesh(new THREE.BoxGeometry(ANCHOR_X * 2, 0.8, 13), concrete);
  deck.position.set(0, BRIDGE_DECK - 0.4, 0);
  deck.castShadow = deck.receiveShadow = true;
  group.add(deck);

  // Solid approach ramps rising from ground level (x = 110) to the deck (x = 56).
  const profile = new THREE.Shape();
  profile.moveTo(ANCHOR_X, BRIDGE_DECK);
  profile.lineTo(110, 0);
  profile.lineTo(110, BED_LEVEL);
  profile.lineTo(ANCHOR_X, BED_LEVEL);
  profile.closePath();
  const rampGeo = new THREE.ExtrudeGeometry(profile, { depth: 13, bevelEnabled: false });
  rampGeo.translate(0, 0, -6.5);
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(rampGeo, concrete);
    ramp.scale.x = side; // mirrored for the west side
    ramp.castShadow = ramp.receiveShadow = true;
    group.add(ramp);
  }

  // Tower piers standing in the river edge.
  const pierGeo = new THREE.BoxGeometry(5, BRIDGE_DECK - BED_LEVEL, 17);
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(pierGeo, concrete);
    pier.position.set(side * TOWER_X, (BRIDGE_DECK + BED_LEVEL) / 2 - 0.4, 0);
    pier.castShadow = pier.receiveShadow = true;
    group.add(pier);
  }
  return group;
}
