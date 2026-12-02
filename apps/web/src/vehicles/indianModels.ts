import * as THREE from 'three';
import { adder, mat, setAnimator, type BoxAdder } from './modelKit';
import { groundOffset, type VehicleSpec } from './vehicleSpecs';

const SKIN = 0xb87c52;
const HEAD_LIGHT = () => mat(0xfff1c4, 0.4, 0, 0xffe9a8);
const TAIL_LIGHT = () => mat(0xaa1111, 0.5, 0, 0x880000);

/** A thin box between two points of the (y, z) plane at x: bike frame tubes, shafts, forks. */
function tube(
  group: THREE.Object3D,
  g: number,
  m: THREE.Material,
  x: number,
  a: { y: number; z: number },
  b: { y: number; z: number },
  thick = 0.04,
): THREE.Mesh {
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dy, dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, thick, len), m);
  mesh.position.set(x, g + (a.y + b.y) / 2, (a.z + b.z) / 2);
  mesh.rotation.x = -Math.atan2(dy, dz);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

/** A seated or standing person from boxes; `lean` tilts the torso forward (radians). */
function person(
  add: BoxAdder,
  shirt: number,
  x: number,
  y: number,
  z: number,
  lean = 0.2,
  trousers = 0x37474f,
): void {
  add(mat(trousers, 0.9), 0.3, 0.2, 0.5, x, y + 0.1, z + 0.15); // thighs
  add(mat(shirt, 0.85), 0.36, 0.55, 0.22, x, y + 0.5, z).rotation.x = lean;
  add(mat(SKIN, 0.8), 0.2, 0.2, 0.2, x, y + 0.95, z + lean * 0.5);
  add(mat(0x1a1a1a, 0.9), 0.22, 0.08, 0.22, x, y + 1.08, z + lean * 0.5); // hair
}

/** Light blue scooter with a step-through frame and a rider. */
export function createScooterBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const paint = mat(spec.paint, 0.4, 0.4);
  const dark = mat(0x1a1a1a, 0.7, 0.3);
  add(paint, 0.34, 0.08, 0.7, 0, 0.3, 0.05); // floorboard
  add(paint, 0.3, 0.7, 0.14, 0, 0.62, 0.45).rotation.x = -0.2; // front leg shield
  add(paint, 0.32, 0.38, 0.6, 0, 0.5, -0.6); // rear body / engine cover
  add(mat(0x222222, 0.9), 0.3, 0.1, 0.6, 0, 0.74, -0.55); // seat
  add(dark, 0.7, 0.05, 0.05, 0, 1.0, 0.45); // handlebar
  add(paint, 0.2, 0.16, 0.16, 0, 1.02, 0.5); // headset
  add(HEAD_LIGHT(), 0.18, 0.16, 0.1, 0, 0.98, 0.6);
  add(TAIL_LIGHT(), 0.16, 0.06, 0.05, 0, 0.55, -0.92);
  person(add, 0xf9a825, 0, 0.8, -0.5, 0.15);
  return group;
}

/** Roadster bicycle with a basket and a cyclist. */
export function createBicycleBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const frame = mat(spec.paint, 0.4, 0.5);
  const dark = mat(0x1a1a1a, 0.7, 0.3);
  const top = { y: 0.78, z: -0.3 };
  const headTube = { y: 0.8, z: 0.5 };
  const bottom = { y: 0.38, z: -0.05 };
  const rear = { y: 0.34, z: -0.65 };
  const front = { y: 0.34, z: 0.65 };
  tube(group, g, frame, 0, top, headTube); // top tube
  tube(group, g, frame, 0, bottom, headTube); // down tube
  tube(group, g, frame, 0, bottom, top); // seat tube
  tube(group, g, frame, 0.05, top, rear, 0.03); // seat stays
  tube(group, g, frame, 0.05, bottom, rear, 0.03); // chain stays
  tube(group, g, dark, 0.04, headTube, front, 0.035); // fork
  add(dark, 0.55, 0.04, 0.04, 0, 0.98, 0.5); // handlebar
  add(mat(0x222222, 0.9), 0.16, 0.06, 0.28, 0, 0.9, -0.34); // saddle
  add(mat(0xcfd3d6, 1, 0.5), 0.16, 0.16, 0.04, 0.12, 0.38, -0.05); // pedal / crank
  add(mat(0xc49a6c, 0.9), 0.3, 0.2, 0.28, 0, 0.82, 0.78); // wicker basket
  add(mat(0xcfd3d6, 1, 0.6), 0.1, 0.06, 0.06, 0.2, 1.02, 0.5); // bell
  add(TAIL_LIGHT(), 0.08, 0.06, 0.04, 0, 0.55, -0.82);
  person(add, 0x43a047, 0, 0.82, -0.28, 0.45, 0xf5f5f5);
  return group;
}

/** Cycle-rickshaw: driver up front, passenger bench under a coloured hood, bell on the bars. */
export function createCycleRickshawBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const paint = mat(spec.paint, 0.5, 0.15);
  const frame = mat(0x1a1a1a, 0.7, 0.3);
  const yellow = mat(0xfdd835, 0.6);
  const hoodMat = mat(0x1565c0, 0.8);
  // Frame from the passenger carriage down to the front fork.
  tube(group, g, frame, 0, { y: 0.55, z: -0.5 }, { y: 0.6, z: 1.0 }, 0.06);
  tube(group, g, frame, 0, { y: 0.4, z: 0.3 }, { y: 0.9, z: 0.4 }, 0.05);
  tube(group, g, frame, 0, { y: 0.9, z: 0.9 }, { y: 0.4, z: 1.05 }, 0.05); // fork
  add(frame, 0.7, 0.04, 0.04, 0, 1.15, 0.95); // handlebar
  add(mat(0xcfd3d6, 1, 0.6), 0.1, 0.07, 0.07, 0.2, 1.2, 0.95); // bell
  add(mat(0x222222, 0.9), 0.18, 0.06, 0.3, 0, 1.0, 0.35); // saddle
  person(add, 0xeeeeee, 0, 0.95, 0.33, 0.35, 0x4a3b2a);
  // Passenger carriage.
  add(paint, 1.2, 0.12, 1.2, 0, 0.5, -0.65); // floor
  add(paint, 1.2, 0.5, 0.12, 0, 0.8, -1.2); // back panel
  add(mat(0xd32f2f, 0.9), 1.0, 0.18, 0.6, 0, 0.7, -0.8); // cushion
  add(yellow, 0.06, 0.4, 0.9, 0.6, 0.8, -0.65); // side panels
  add(yellow, 0.06, 0.4, 0.9, -0.6, 0.8, -0.65);
  for (const x of [-0.55, 0.55]) add(frame, 0.04, 1.1, 0.04, x, 1.35, -0.2); // hood posts
  const hood = add(hoodMat, 1.3, 0.06, 1.5, 0, 1.95, -0.7);
  hood.rotation.x = 0.12;
  add(yellow, 1.32, 0.05, 0.08, 0, 1.9, 0.05); // hood trim
  for (const z of [-0.4, -0.7, -1.0])
    add(mat(0xe53935, 0.7), 1.32, 0.02, 0.1, 0, 1.99, z).rotation.x = 0.12; // painted stripes
  add(TAIL_LIGHT(), 0.1, 0.08, 0.04, 0, 0.6, -1.28);
  return group;
}

/** Cycle-van: cyclist up front, flat bed behind loaded with sacks and a crate. */
export function createCycleVanBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const paint = mat(spec.paint, 0.5, 0.15);
  const frame = mat(0x1a1a1a, 0.7, 0.3);
  tube(group, g, frame, 0, { y: 0.5, z: -0.5 }, { y: 0.55, z: 1.15 }, 0.06);
  tube(group, g, frame, 0, { y: 0.9, z: 1.05 }, { y: 0.4, z: 1.15 }, 0.05); // fork
  add(frame, 0.7, 0.04, 0.04, 0, 1.15, 1.05);
  add(mat(0x222222, 0.9), 0.18, 0.06, 0.3, 0, 1.0, 0.4);
  person(add, 0xff7043, 0, 0.95, 0.38, 0.35, 0x37474f);
  add(paint, 1.4, 0.1, 1.9, 0, 0.52, -0.75); // flat bed
  for (const x of [-0.7, 0.7]) add(paint, 0.05, 0.16, 1.9, x, 0.65, -0.75); // low rails
  add(mat(0xd7ccc8, 0.95), 0.6, 0.4, 0.8, -0.3, 0.77, -0.8); // sacks
  add(mat(0xc8b08a, 0.95), 0.5, 0.35, 0.7, 0.35, 0.74, -1.0);
  add(mat(0x8d6e63, 0.9), 0.5, 0.3, 0.5, 0.3, 1.05, -1.0); // crate
  add(TAIL_LIGHT(), 0.1, 0.08, 0.04, 0, 0.6, -1.72);
  return group;
}

/** Orange minibus: smaller than the city bus, window band, destination board, roof rack. */
export function createMinibusBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const body = mat(spec.paint, 0.5, 0.2);
  const white = mat(0xf4f4ef, 0.6);
  const glass = mat(0x1b2630, 0.1, 0.8);
  add(body, 2.0, 0.8, 6.4, 0, 0.75, 0);
  add(white, 2.0, 1.15, 6.4, 0, 1.72, 0);
  add(glass, 2.04, 0.65, 5.2, 0, 1.85, -0.4);
  add(glass, 1.8, 0.7, 6.44, 0, 1.85, 0);
  add(glass, 1.7, 0.7, 0.06, 0, 1.8, 3.2); // windscreen
  add(white, 2.0, 0.1, 6.3, 0, 2.35, 0);
  add(mat(0x333333, 0.8), 1.7, 0.05, 2.4, 0, 2.43, -0.8); // roof rack floor
  for (const z of [-1.9, 0.3]) add(mat(0xcfd3d6, 1, 0.4), 1.7, 0.1, 0.05, 0, 2.5, z);
  add(mat(0x111111, 0.8, 0, 0xffb300), 1.2, 0.3, 0.06, 0, 2.2, 3.22); // destination board
  add(mat(0xcfd3d6, 1, 0.25), 2.05, 0.15, 0.12, 0, 0.45, 3.25);
  add(mat(0xcfd3d6, 1, 0.25), 2.05, 0.15, 0.12, 0, 0.45, -3.25);
  add(mat(0xfdd835, 0.6), 2.02, 0.12, 6.42, 0, 1.12, 0); // livery stripe
  for (const x of [-0.7, 0.7]) {
    add(HEAD_LIGHT(), 0.3, 0.22, 0.08, x, 0.8, 3.22);
    add(TAIL_LIGHT(), 0.25, 0.22, 0.08, x, 0.8, -3.22);
  }
  return group;
}

/** White ambulance van with a generic green stripe and a flashing red/blue light bar. */
export function createAmbulanceBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const white = mat(spec.paint, 0.4, 0.15);
  const glass = mat(0x1b2630, 0.1, 0.8);
  const green = mat(0x2e9e5b, 0.5);
  add(white, 1.9, 0.9, 5.3, 0, 0.8, 0); // lower body
  add(white, 1.9, 1.15, 3.3, 0, 1.8, -0.95); // tall rear box
  add(white, 1.85, 0.7, 1.7, 0, 1.55, 1.7); // cab
  add(glass, 1.6, 0.5, 0.06, 0, 1.7, 2.56); // windscreen
  add(glass, 1.92, 0.4, 1.0, 0, 1.7, 1.9); // cab side glass
  add(green, 1.93, 0.18, 5.0, 0, 1.0, 0); // generic stripe
  add(green, 1.5, 0.18, 0.04, 0, 1.0, -2.66);
  add(mat(0xcfd3d6, 1, 0.25), 2.0, 0.15, 0.14, 0, 0.5, 2.68);
  add(mat(0xcfd3d6, 1, 0.25), 2.0, 0.15, 0.14, 0, 0.5, -2.68);
  for (const x of [-0.65, 0.65]) {
    add(HEAD_LIGHT(), 0.3, 0.2, 0.08, x, 0.85, 2.66);
    add(TAIL_LIGHT(), 0.25, 0.4, 0.08, x, 1.4, -2.66);
  }
  // Light bar on the cab roof; the halves flash alternately while the siren is on.
  const redMat = mat(0xd50000, 0.4, 0, 0x550000);
  const blueMat = mat(0x1565ff, 0.4, 0, 0x001a66);
  add(mat(0x222222, 0.7), 1.5, 0.08, 0.35, 0, 1.94, 1.5);
  add(redMat, 0.7, 0.14, 0.3, -0.38, 2.03, 1.5);
  add(blueMat, 0.7, 0.14, 0.3, 0.38, 2.03, 1.5);
  const light = new THREE.PointLight(0xff3030, 0, 8);
  light.position.set(0, g + 2.4, 1.5);
  group.add(light);
  setAnimator(group, (t, _speed, st) => {
    const on = st.siren;
    const phase = Math.sin(t * 14) > 0;
    redMat.emissiveIntensity = on ? (phase ? 2.5 : 0.1) : 0.25;
    blueMat.emissiveIntensity = on ? (phase ? 0.1 : 2.5) : 0.25;
    light.intensity = on ? 6 : 0;
    light.color.setHex(phase ? 0xff2020 : 0x2060ff);
  });
  return group;
}

/** A chestnut horse figure from boxes; legs, head and tail are animated by the returned hook. */
export function createHorse(): {
  group: THREE.Group;
  animate: (time: number, speed: number) => void;
} {
  const group = new THREE.Group();
  const coat = mat(0x7b4a2a, 0.85);
  const dark = mat(0x2b1a10, 0.9);
  const box = (
    m: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    return mesh;
  };
  group.add(box(coat, 0.55, 0.62, 1.4, 0, 1.15, 0)); // barrel
  const neck = box(coat, 0.26, 0.7, 0.3, 0, 1.65, 0.7);
  neck.rotation.x = 0.5;
  group.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 1.95, 0.9);
  head.add(box(coat, 0.22, 0.24, 0.5, 0, 0, 0.18));
  head.add(box(dark, 0.06, 0.16, 0.06, 0.07, 0.17, 0.0)); // ears
  head.add(box(dark, 0.06, 0.16, 0.06, -0.07, 0.17, 0.0));
  head.add(box(mat(0xf5deb3, 0.8), 0.08, 0.08, 0.04, 0, -0.06, 0.45)); // blaze/muzzle
  group.add(head);
  group.add(box(dark, 0.08, 0.5, 0.2, 0, 1.75, 0.58).rotateX(0.5)); // mane
  const tail = new THREE.Group();
  tail.position.set(0, 1.3, -0.72);
  tail.add(box(dark, 0.1, 0.55, 0.1, 0, -0.25, -0.05));
  group.add(tail);
  group.add(box(mat(0xb71c1c, 0.8), 0.6, 0.06, 0.5, 0, 1.49, 0.05)); // red saddle cloth
  const legs: THREE.Group[] = [];
  for (const [x, z] of [
    [0.2, 0.55],
    [-0.2, 0.55],
    [0.2, -0.55],
    [-0.2, -0.55],
  ] as const) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.85, z);
    leg.add(box(coat, 0.14, 0.85, 0.14, 0, -0.42, 0));
    leg.add(box(dark, 0.16, 0.12, 0.18, 0, -0.85, 0.02)); // hoof
    group.add(leg);
    legs.push(leg);
  }
  return {
    group,
    animate(time, speed) {
      const moving = Math.min(1, Math.abs(speed) / 1.5);
      const phase = time * (3 + Math.abs(speed) * 0.9);
      const amp = Math.min(0.75, 0.2 + Math.abs(speed) * 0.08) * moving;
      // Diagonal gait: front-right with rear-left.
      legs[0]!.rotation.x = Math.sin(phase) * amp;
      legs[3]!.rotation.x = Math.sin(phase) * amp;
      legs[1]!.rotation.x = Math.sin(phase + Math.PI) * amp;
      legs[2]!.rotation.x = Math.sin(phase + Math.PI) * amp;
      head.rotation.x = Math.sin(phase * 2) * 0.06 * moving + Math.sin(time * 1.3) * 0.03;
      tail.rotation.x = 0.2 + Math.sin(time * 2.2 + phase * 0.3) * 0.15;
      group.position.y = Math.abs(Math.sin(phase)) * 0.03 * moving;
    },
  };
}

/** Victoria carriage: open two-seat body with a fold-down hood, a coachman seat and the horse. */
export function createVictoriaBody(spec: VehicleSpec): THREE.Group {
  const group = new THREE.Group();
  const g = groundOffset(spec);
  const add = adder(group, g);
  const lacquer = mat(spec.paint, 0.35, 0.25);
  const black = mat(0x1a1a1a, 0.8);
  const gold = mat(0xd4af37, 0.4, 0.8);
  const velvet = mat(0xb71c1c, 0.9);
  add(black, 1.3, 0.12, 3.1, 0, 0.72, -1.15); // undercarriage
  add(lacquer, 1.4, 0.45, 2.1, 0, 0.98, -1.35); // body tub
  add(lacquer, 1.45, 0.08, 2.15, 0, 1.24, -1.35); // gunwale
  add(velvet, 1.2, 0.18, 0.7, 0, 1.4, -1.9); // rear (facing forward) bench
  add(velvet, 1.2, 0.5, 0.14, 0, 1.65, -2.3); // back rest
  add(velvet, 1.2, 0.18, 0.5, 0, 1.4, -1.0); // second seat
  add(velvet, 1.2, 0.4, 0.12, 0, 1.6, -1.25);
  // Fold-down hood: a leather slab on an angled arc of ribs, folded behind the rear seat.
  const hood = add(black, 1.35, 0.06, 1.3, 0, 1.95, -1.9);
  hood.rotation.x = -0.35;
  for (const x of [-0.66, 0.66]) add(black, 0.05, 0.6, 0.05, x, 1.62, -2.05).rotation.x = -0.3;
  // Coachman's box and dash.
  add(lacquer, 1.3, 0.5, 0.6, 0, 1.0, 0.4);
  add(velvet, 1.1, 0.14, 0.5, 0, 1.3, 0.3);
  add(lacquer, 1.2, 0.5, 0.1, 0, 1.0, 0.7).rotation.x = 0.4; // dash board
  person(add, 0xeeeeee, 0, 1.28, 0.2, 0.1, 0x4a3b2a);
  // Lamps and gilding.
  for (const x of [-0.72, 0.72]) {
    add(gold, 0.1, 0.18, 0.1, x, 1.5, 0.55);
    add(HEAD_LIGHT(), 0.07, 0.1, 0.07, x, 1.5, 0.62);
  }
  add(gold, 1.42, 0.05, 2.12, 0, 1.0, -1.35).scale.set(1.01, 0.5, 1.01);
  // Shafts and harness to the horse.
  for (const x of [-0.45, 0.45])
    tube(group, g, mat(0x5d4037, 0.9), x, { y: 0.85, z: 0.5 }, { y: 1.05, z: 2.2 }, 0.07);
  const horse = createHorse();
  horse.group.position.set(0, g + 0.02, 1.9);
  horse.group.scale.setScalar(0.95);
  group.add(horse.group);
  setAnimator(group, (t, speed) => horse.animate(t, speed));
  return group;
}
