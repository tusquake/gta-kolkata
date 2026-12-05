import * as THREE from 'three';
import { emotePose, type EmoteName } from '../people/emotes';
import { pickLook } from './lookPicker';

// --- shared geometry / material caches (keeps hundreds of people cheap) ---------------------------
const geoCache = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = make()));
  return g;
};
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const material = (color: number, roughness = 0.85) => {
  const k = `${color}:${roughness}`;
  let m = matCache.get(k);
  if (!m) matCache.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness })));
  return m;
};
const shade = (color: number, k: number): number => {
  const c = new THREE.Color(color);
  c.multiplyScalar(k);
  return c.getHex();
};

/** Everyday clothing palettes so a crowd doesn't look cloned. */
export const KURTA_COLORS = [
  0x2f8f9d, 0xd9a441, 0xb5483a, 0x5a7d3a, 0xe8e2d0, 0x6a4c93, 0x3a5f9e, 0xcf6a87,
];
export const SKIN_TONES = [0xb87c52, 0x9c6540, 0xc99568, 0x7a4e30, 0xd4a574, 0x8a5a3a];

export type OutfitStyle = 'kurta' | 'shirt' | 'saree' | 'lungi' | 'dhuti' | 'uniform' | 'tshirt';
export type HairStyle =
  | 'short'
  | 'bun'
  | 'long'
  | 'bald'
  | 'cap'
  | 'topi'
  | 'turban'
  | 'skullcap'
  | 'dhaka';
/** Still poses for city life (see setPose). */
export type Pose =
  | 'pray'
  | 'bend'
  | 'crouch'
  | 'sit'
  | 'lotus'
  | 'tree'
  | 'arms-up'
  | 'warrior'
  | 'water'
  | 'wave';
export type Accessory = 'none' | 'tiffin' | 'bag' | 'newspaper';

/** Everything that makes one person look different from the next. */
export interface Look {
  style: OutfitStyle;
  top: number;
  bottom: number;
  skin: number;
  /** Border / pallu / trim colour. */
  accent: number;
  hair: HairStyle;
  hairColor: number;
  female: boolean;
  beard: boolean;
  /** Height scale (1 = 1.7 m) and build (width scale). */
  height: number;
  build: number;
  accessory: Accessory;
  /** Elders: forward lean of the torso in radians (0 = upright). */
  stoop?: number;
  /** Carries a walking stick (the staff shows once the close-up figure exists). */
  cane?: boolean;
}

const DEFAULT_LOOK: Look = {
  style: 'kurta',
  top: 0x2f8f9d,
  bottom: 0x2b2b33,
  skin: 0xb87c52,
  accent: 0xe8e2d0,
  hair: 'short',
  hairColor: 0x15110e,
  female: false,
  beard: false,
  height: 1,
  build: 1,
  accessory: 'none',
};

const STICK_GEO = new THREE.CylinderGeometry(0.022, 0.026, 1.25, 7);
const STICK_RING = new THREE.TorusGeometry(0.026, 0.007, 4, 8);
const STICK_MAT = new THREE.MeshLambertMaterial({ color: 0xc9a64a });
const STICK_NODE = new THREE.MeshLambertMaterial({ color: 0x7a5a1c });

const LONG_GARMENTS: OutfitStyle[] = ['saree', 'lungi', 'dhuti'];

/**
 * Procedural pedestrian (origin at the feet, ~1.7 m tall). Two detail levels share one rig:
 * a cheap figure for the distance and a fully articulated one (neck, face, hair, elbows, knees,
 * clothing styles such as saree, kurta, lungi, dhuti, school uniform) for anyone close by.
 */
export class CharacterModel {
  readonly root = new THREE.Group();
  /** Pivot at the feet used for the cartoon fall-over animation. */
  private readonly inner = new THREE.Group();
  readonly look: Look;
  private lite: THREE.Group;
  private full: THREE.Group | null = null;
  private detailed = false;
  private phase = Math.random() * 6;
  private clock = Math.random() * 10;
  /** Meshes that use the main garment colour (see recolor). */
  private readonly clothMeshes: THREE.Mesh[] = [];
  private umbrella: THREE.Group | null = null;

  // Rig handles (detailed variant).
  private hipL!: THREE.Group;
  private hipR!: THREE.Group;
  private kneeL!: THREE.Group;
  private kneeR!: THREE.Group;
  private shoulderL!: THREE.Group;
  private shoulderR!: THREE.Group;
  private elbowL!: THREE.Group;
  private elbowR!: THREE.Group;
  private torso!: THREE.Group;
  private head!: THREE.Group;
  private skirt: THREE.Mesh | null = null;
  // Rig handles (lite variant).
  private liteLegs: THREE.Group[] = [];
  private liteArms: THREE.Group[] = [];

  constructor(kurta = 0x2f8f9d, skin = 0xb87c52, trousers = 0x2b2b33, look: Partial<Look> = {}) {
    this.look = { ...DEFAULT_LOOK, top: kurta, skin, bottom: trousers, ...look };
    this.root.add(this.inner);
    this.root.scale.setScalar(this.look.height);
    this.lite = this.buildLite();
    this.inner.add(this.lite);
  }

  // ---- construction ---------------------------------------------------------------------------

  private mesh(
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = true,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    return mesh;
  }

  /** The distant figure: a handful of meshes, no shadow casting. */
  private buildLite(): THREE.Group {
    const L = this.look;
    const g = new THREE.Group();
    const skinM = material(L.skin, 0.8);
    const cloth = material(L.top);
    const lower = material(L.style === 'saree' ? L.top : L.bottom, 0.9);
    const torso = this.mesh(
      geo('lite-torso', () => new THREE.BoxGeometry(0.4, 0.62, 0.22)),
      cloth,
      0,
      1.25,
      0,
      false,
    );
    this.clothMeshes.push(torso);
    g.add(torso);
    g.add(
      this.mesh(
        geo('lite-head', () => new THREE.SphereGeometry(0.11, 8, 6)),
        skinM,
        0,
        1.68,
        0,
        false,
      ),
    );
    if (L.hair !== 'bald') {
      g.add(
        this.mesh(
          geo(
            'lite-hair',
            () => new THREE.SphereGeometry(0.115, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
          ),
          material(L.hairColor, 0.9),
          0,
          1.7,
          -0.01,
          false,
        ),
      );
    }
    if (LONG_GARMENTS.includes(L.style) || (L.style === 'kurta' && L.female)) {
      g.add(
        this.mesh(
          geo('lite-skirt', () => new THREE.CylinderGeometry(0.17, 0.22, 0.85, 8, 1, true)),
          material(L.style === 'dhuti' ? 0xf4efe0 : L.style === 'lungi' ? L.accent : L.bottom, 0.9),
          0,
          0.5,
          0,
          false,
        ),
      );
    }
    for (const x of [-0.09, 0.09]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.9, 0);
      leg.add(
        this.mesh(
          geo('lite-leg', () => new THREE.BoxGeometry(0.15, 0.88, 0.16)),
          lower,
          0,
          -0.44,
          0,
          false,
        ),
      );
      g.add(leg);
      this.liteLegs.push(leg);
    }
    for (const x of [-0.27, 0.27]) {
      const arm = new THREE.Group();
      arm.position.set(x, 1.5, 0);
      arm.add(
        this.mesh(
          geo('lite-arm', () => new THREE.BoxGeometry(0.1, 0.56, 0.12)),
          cloth,
          0,
          -0.28,
          0,
          false,
        ),
      );
      g.add(arm);
      this.liteArms.push(arm);
    }
    return g;
  }

  /** The articulated figure: built the first time someone walks up close. */
  private buildFull(): THREE.Group {
    const L = this.look;
    const g = new THREE.Group();
    const skinM = material(L.skin, 0.75);
    const topM = material(L.top);
    const bottomM = material(L.bottom, 0.9);
    const hairM = material(L.hairColor, 0.85);
    const dark = material(0x16110d, 0.6);
    const w = L.build * (L.female ? 0.9 : 1);
    const longGarment = LONG_GARMENTS.includes(L.style);
    const tunic = L.style === 'kurta';
    const sleeveCloth = L.style !== 'tshirt' && L.style !== 'saree' ? topM : skinM;
    const mk = (
      key: string,
      make: () => THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => this.mesh(geo(key, make), m, x, y, z);

    // Pelvis and torso (tapered, slightly oval).
    g.add(
      mk(
        'pelvis',
        () => new THREE.BoxGeometry(0.3, 0.14, 0.19),
        L.style === 'saree' ? material(shade(L.top, 0.8), 0.9) : bottomM,
        0,
        0.93,
        0,
      ),
    );
    this.torso = new THREE.Group();
    this.torso.position.set(0, 1.0, 0);
    const chest = mk(
      'chest',
      () => new THREE.CylinderGeometry(0.17, 0.135, 0.5, 12),
      topM,
      0,
      0.25,
      0,
    );
    chest.scale.set(1.28 * w, 1, 0.8);
    this.clothMeshes.push(chest);
    this.torso.add(chest);
    this.torso.add(
      mk('neck', () => new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8), skinM, 0, 0.55, 0),
    );
    if (L.style === 'uniform' || L.style === 'shirt') {
      this.torso.add(
        mk(
          'collar',
          () => new THREE.BoxGeometry(0.13, 0.03, 0.1),
          material(shade(L.top, 1.1), 0.8),
          0,
          0.5,
          0.02,
        ),
      );
    }
    if (L.style === 'saree') {
      // Pallu across the shoulder and down the back, with a border stripe.
      const pallu = mk(
        'pallu',
        () => new THREE.BoxGeometry(0.2, 0.62, 0.025),
        material(L.accent, 0.85),
        -0.1,
        0.18,
        -0.115,
      );
      pallu.rotation.z = 0.12;
      this.torso.add(pallu);
      this.torso.add(
        mk(
          'pallu-edge',
          () => new THREE.BoxGeometry(0.2, 0.04, 0.03),
          material(0xffd54a, 0.5),
          -0.1,
          -0.1,
          -0.117,
        ),
      );
      const blouse = mk(
        'blouse',
        () => new THREE.CylinderGeometry(0.172, 0.14, 0.22, 12),
        material(L.accent, 0.85),
        0,
        0.39,
        0,
      );
      blouse.scale.set(1.28 * w, 1, 0.8);
      this.torso.add(blouse);
    }
    g.add(this.torso);

    // Head: oval skull, face, ears, hair.
    this.head = new THREE.Group();
    this.head.position.set(0, 1.66, 0);
    const skull = mk('skull', () => new THREE.SphereGeometry(0.105, 14, 12), skinM, 0, 0.04, 0);
    skull.scale.set(0.9, 1.08, 1);
    this.head.add(skull);
    for (const x of [-0.04, 0.04]) {
      this.head.add(mk('eye', () => new THREE.SphereGeometry(0.013, 6, 5), dark, x, 0.05, 0.095));
      this.head.add(
        mk('brow', () => new THREE.BoxGeometry(0.04, 0.008, 0.01), hairM, x, 0.083, 0.098),
      );
      this.head.add(
        mk('ear', () => new THREE.SphereGeometry(0.022, 6, 5), skinM, x * 2.4, 0.03, 0),
      );
    }
    this.head.add(
      mk(
        'nose',
        () => new THREE.BoxGeometry(0.018, 0.04, 0.03),
        material(shade(L.skin, 0.9), 0.8),
        0,
        0.02,
        0.1,
      ),
    );
    this.head.add(
      mk(
        'mouth',
        () => new THREE.BoxGeometry(0.04, 0.008, 0.01),
        material(0x6b2f2a, 0.6),
        0,
        -0.03,
        0.098,
      ),
    );
    this.addHair(this.head, hairM);
    if (L.beard)
      this.head.add(
        mk('beard', () => new THREE.BoxGeometry(0.075, 0.055, 0.04), hairM, 0, -0.065, 0.075),
      );
    if (L.female && L.style === 'saree') {
      // A small red bindi.
      this.head.add(
        mk(
          'bindi',
          () => new THREE.SphereGeometry(0.007, 5, 4),
          material(0xc0142a, 0.6),
          0,
          0.085,
          0.103,
        ),
      );
    }
    g.add(this.head);

    // Arms with elbows.
    const makeArm = (side: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.215 * w, 1.46, 0);
      shoulder.add(
        mk('shoulder', () => new THREE.SphereGeometry(0.052, 8, 6), sleeveCloth, 0, 0, 0),
      );
      const upper = mk(
        'upper-arm',
        () => new THREE.CylinderGeometry(0.042, 0.036, 0.28, 8),
        sleeveCloth,
        0,
        -0.14,
        0,
      );
      if (sleeveCloth === topM) this.clothMeshes.push(upper);
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      const longSleeve = tunic || L.style === 'shirt' || L.style === 'uniform';
      elbow.add(
        mk(
          'forearm',
          () => new THREE.CylinderGeometry(0.036, 0.03, 0.26, 8),
          longSleeve ? topM : skinM,
          0,
          -0.13,
          0,
        ),
      );
      elbow.add(mk('hand', () => new THREE.SphereGeometry(0.038, 8, 6), skinM, 0, -0.28, 0));
      if (L.female && L.style === 'saree') {
        for (const dy of [-0.2, -0.16, -0.12]) {
          elbow.add(
            mk(
              'bangle',
              () => new THREE.TorusGeometry(0.034, 0.005, 5, 10),
              material(0xf6efe0, 0.4),
              0,
              dy,
              0,
            ).rotateX(Math.PI / 2),
          );
        }
      }
      shoulder.add(elbow);
      g.add(shoulder);
      return { shoulder, elbow };
    };
    const aL = makeArm(-1);
    const aR = makeArm(1);
    this.shoulderL = aL.shoulder;
    this.elbowL = aL.elbow;
    this.shoulderR = aR.shoulder;
    this.elbowR = aR.elbow;

    // Legs with knees (hidden under long garments, but the feet still show).
    const makeLeg = (side: number) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.085 * w, 0.92, 0);
      const legM = longGarment ? skinM : bottomM;
      hip.add(
        mk('thigh', () => new THREE.CylinderGeometry(0.07, 0.055, 0.45, 8), legM, 0, -0.225, 0),
      );
      const knee = new THREE.Group();
      knee.position.set(0, -0.45, 0);
      knee.add(
        mk('shin', () => new THREE.CylinderGeometry(0.052, 0.04, 0.42, 8), legM, 0, -0.21, 0),
      );
      knee.add(
        mk(
          'foot',
          () => new THREE.BoxGeometry(0.09, 0.055, 0.21),
          material(L.style === 'uniform' ? 0x111111 : 0x3a2a1d, 0.7),
          0,
          -0.4,
          0.045,
        ),
      );
      hip.add(knee);
      g.add(hip);
      return { hip, knee };
    };
    const lL = makeLeg(-1);
    const lR = makeLeg(1);
    this.hipL = lL.hip;
    this.kneeL = lL.knee;
    this.hipR = lR.hip;
    this.kneeR = lR.knee;

    // Long garments hang from the waist (they sway instead of bending).
    if (longGarment || (tunic && L.female) || L.style === 'uniform') {
      const hem = L.style === 'uniform' ? 0.55 : tunic ? 0.62 : 0.88;
      const colour =
        L.style === 'saree'
          ? L.top
          : L.style === 'dhuti'
            ? 0xf6f1e4
            : L.style === 'lungi'
              ? L.accent
              : tunic
                ? L.top
                : L.bottom;
      const skirt = mk(
        `skirt-${hem}`,
        () => new THREE.CylinderGeometry(0.165, tunic ? 0.22 : 0.27, hem, 14, 1, true),
        material(colour, 0.9),
        0,
        0.97 - hem / 2,
        0,
      );
      (skirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      skirt.scale.set(w, 1, 0.9);
      if (L.style === 'saree' || tunic) this.clothMeshes.push(skirt);
      g.add(skirt);
      this.skirt = skirt;
      // Border band near the hem.
      const border = mk(
        `border-${hem}`,
        () => new THREE.CylinderGeometry(0.255, 0.27, 0.06, 14, 1, true),
        material(L.style === 'dhuti' ? 0x8e1b1b : L.accent, 0.8),
        0,
        0.97 - hem + 0.04,
        0,
      );
      (border.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      border.scale.set(w, 1, 0.9);
      if (L.style !== 'uniform' && !tunic) g.add(border);
    }
    if (L.style === 'kurta' && !L.female) {
      // Men's kurta tail over pyjama trousers.
      const tail = mk(
        'kurta-tail',
        () => new THREE.CylinderGeometry(0.165, 0.2, 0.42, 14, 1, true),
        topM,
        0,
        0.76,
        0,
      );
      (tail.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      tail.scale.set(w, 1, 0.85);
      this.clothMeshes.push(tail);
      g.add(tail);
    }

    // Things people carry.
    if (L.accessory === 'tiffin') {
      const box = mk(
        'tiffin',
        () => new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10),
        material(0xb0b4b8, 0.35),
        0,
        -0.34,
        0.02,
      );
      this.elbowR.add(box);
    } else if (L.accessory === 'bag') {
      g.add(
        mk(
          'bag',
          () => new THREE.BoxGeometry(0.28, 0.22, 0.09),
          material(0x6b4a2f, 0.8),
          -0.2,
          1.0,
          0.1,
        ),
      );
      g.add(
        mk(
          'bag-strap',
          () => new THREE.BoxGeometry(0.03, 0.55, 0.03),
          material(0x4a3220, 0.8),
          -0.09,
          1.25,
          0.1,
        ),
      );
    } else if (L.accessory === 'newspaper') {
      const paper = mk(
        'paper',
        () => new THREE.BoxGeometry(0.3, 0.02, 0.22),
        material(0xe8e4d6, 0.95),
        0,
        -0.22,
        0.12,
      );
      this.elbowR.add(paper);
    }
    return g;
  }

  private addHair(head: THREE.Group, hairM: THREE.Material): void {
    const L = this.look;
    const mk = (
      key: string,
      make: () => THREE.BufferGeometry,
      m: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => this.mesh(geo(key, make), m, x, y, z);
    if (L.hair === 'bald') return;
    if (L.hair === 'topi') {
      head.add(
        mk(
          'topi',
          () => new THREE.CylinderGeometry(0.095, 0.105, 0.075, 12),
          material(0xf4efe0, 0.9),
          0,
          0.12,
          0,
        ),
      );
      return;
    }
    if (L.hair === 'turban' || L.hair === 'skullcap' || L.hair === 'dhaka') {
      const big = L.hair === 'turban';
      head.add(
        mk(
          `hat-${L.hair}`,
          () =>
            big
              ? new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62)
              : L.hair === 'dhaka'
                ? new THREE.CylinderGeometry(0.09, 0.1, 0.1, 12)
                : new THREE.SphereGeometry(0.108, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.4),
          material(L.hairColor, 0.85),
          0,
          big ? 0.06 : L.hair === 'dhaka' ? 0.135 : 0.06,
          big ? -0.005 : 0,
        ),
      );
      return;
    }
    if (L.hair === 'cap') {
      head.add(
        mk(
          'cap',
          () => new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
          material(0x2d4f8a, 0.8),
          0,
          0.05,
          0,
        ),
      );
      head.add(
        mk(
          'cap-brim',
          () => new THREE.BoxGeometry(0.15, 0.012, 0.07),
          material(0x2d4f8a, 0.8),
          0,
          0.075,
          0.1,
        ),
      );
      return;
    }
    head.add(
      mk(
        'hair-cap',
        () => new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairM,
        0,
        0.045,
        -0.006,
      ),
    );
    if (L.hair === 'bun')
      head.add(mk('bun', () => new THREE.SphereGeometry(0.05, 8, 6), hairM, 0, 0.12, -0.075));
    if (L.hair === 'long') {
      head.add(
        mk('hair-back', () => new THREE.BoxGeometry(0.2, 0.32, 0.06), hairM, 0, -0.1, -0.075),
      );
    }
  }

  // ---- public API -----------------------------------------------------------------------------

  /** Switches between the cheap distant figure and the articulated close-up one. */
  setDetail(near: boolean): void {
    if (near === this.detailed) return;
    this.detailed = near;
    if (near && !this.full) {
      this.full = this.buildFull();
      this.inner.add(this.full);
    }
    this.lite.visible = !near;
    if (this.full) this.full.visible = near;
    if (near && this.look.cane) this.setStick(true);
  }

  get isDetailed(): boolean {
    return this.detailed;
  }

  /** Changes the main garment colour (the shop's outfits). */
  recolor(kurta: number): void {
    this.look.top = kurta;
    for (const m of this.clothMeshes) m.material = material(kurta);
  }

  /** Re-dresses the figure (story protagonists): merges the look and rebuilds the meshes. */
  applyLook(look: Partial<Look>): void {
    Object.assign(this.look, look);
    this.root.scale.setScalar(this.look.height);
    this.inner.remove(this.lite);
    if (this.full) this.inner.remove(this.full);
    this.full = null;
    this.skirt = null;
    this.clothMeshes.length = 0;
    this.lite = this.buildLite();
    this.inner.add(this.lite);
    const near = this.detailed;
    this.detailed = false;
    this.setDetail(near);
  }

  /** Raises an umbrella when it rains. */
  setUmbrella(on: boolean): void {
    if (on && !this.umbrella) {
      const u = new THREE.Group();
      const canopy = this.mesh(
        geo('umbrella', () => new THREE.ConeGeometry(0.5, 0.2, 12, 1, true)),
        material(0x222a44, 0.7),
        0,
        2.1,
        0,
      );
      (canopy.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      u.add(
        canopy,
        this.mesh(
          geo('umb-stick', () => new THREE.CylinderGeometry(0.01, 0.01, 0.8, 5)),
          material(0x111111),
          0,
          1.7,
          0,
        ),
      );
      this.inner.add(u);
      this.umbrella = u;
    }
    if (this.umbrella) this.umbrella.visible = on;
  }

  /** Random but plausible Kolkata look: sarees, kurtas, shirts, lungis, dhutis and more. */
  static random(
    rng: () => number = Math.random,
    ctx: { hour?: number; zone?: string; weekday?: boolean } = {},
  ): CharacterModel {
    const p = pickLook(rng, ctx.hour ?? 12, ctx.zone ?? 'streets', ctx.weekday ?? true);
    return new CharacterModel(p.look.top, p.look.skin, p.look.bottom, p.look);
  }

  /** A school child in uniform (smaller, white shirt and navy shorts/skirt). */
  static child(rng: () => number = Math.random): CharacterModel {
    const girl = rng() < 0.5;
    return new CharacterModel(
      0xf4f4f0,
      SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)]!,
      0x1d2a5a,
      {
        style: 'uniform',
        accent: 0x1d2a5a,
        hair: girl ? 'long' : 'short',
        female: girl,
        height: 0.72 + rng() * 0.1,
        build: 0.85,
        accessory: 'bag',
      },
    );
  }

  /** speed in m/s drives stride rate and swing; 0 gives a relaxed standing pose with breathing. */
  animate(dt: number, speed: number, airborne: boolean): void {
    this.clock += dt;
    if (this.emote && speed > 1.2) this.emote = null;
    this.phase += dt * (3 + speed * 1.6);
    const sf = airborne ? 0.3 : Math.min(speed / 4, 1);
    const p = this.phase;
    if (!this.detailed) {
      const swing = Math.sin(p) * sf * 0.9;
      this.liteLegs[0]!.rotation.x = swing;
      this.liteLegs[1]!.rotation.x = -swing;
      this.liteArms[0]!.rotation.x = -swing * 0.8;
      this.liteArms[1]!.rotation.x = swing * 0.8;
      this.applyAttack(dt);
      this.applyGuard();
      this.applyPose();
      this.applyEmote(dt);
      return;
    }
    const A = 0.62 * sf;
    const K = 0.9 * sf;
    // Thighs swing; knees flex while the leg moves forward (positive x rotates a hanging limb back).
    this.hipL.rotation.x = -Math.sin(p) * A;
    this.hipR.rotation.x = Math.sin(p) * A;
    this.kneeL.rotation.x = Math.max(0, Math.cos(p)) * K;
    this.kneeR.rotation.x = Math.max(0, -Math.cos(p)) * K;
    // Arms swing against the legs with a bent elbow; hands lift when the person jumps.
    const arm = 0.5 * sf;
    const lift = airborne ? -2.2 : 0;
    this.shoulderL.rotation.x = Math.sin(p) * arm + lift;
    this.shoulderR.rotation.x = -Math.sin(p) * arm + lift;
    this.shoulderL.rotation.z = airborne ? -0.6 : -0.04;
    this.shoulderR.rotation.z = airborne ? 0.6 : 0.04;
    const flex = -(0.12 + 0.5 * sf);
    this.elbowL.rotation.x = flex;
    this.elbowR.rotation.x =
      this.look.accessory === 'tiffin' || this.look.accessory === 'newspaper' ? -1.1 : flex;
    // Torso twists with the stride, bobs, leans forward when hurrying and breathes when still.
    this.torso.rotation.y = Math.sin(p) * 0.1 * sf;
    this.torso.rotation.x = 0.06 * sf + (this.look.stoop ?? 0);
    this.torso.scale.y = 1 + Math.sin(this.clock * 1.7) * 0.012 * (1 - sf);
    this.head.rotation.y = Math.sin(this.clock * 0.6) * 0.18 * (1 - sf) - Math.sin(p) * 0.05 * sf;
    this.full!.position.y = Math.abs(Math.sin(p)) * 0.035 * sf;
    if (this.skirt) this.skirt.rotation.y = Math.sin(p) * 0.12 * sf;
    this.applyAttack(dt);
    this.applyGuard();
    this.applyPose();
    this.applyEmote(dt);
  }

  // ---- emotes (CR01); sitting uses setPose('sit') ------------------------------------------------

  private emote: { name: EmoteName; t: number } | null = null;

  /** Plays an emote on the arms and torso; walking away (or another emote) interrupts it. */
  playEmote(name: EmoteName): void {
    this.emote = { name, t: 0 };
  }

  stopEmote(): void {
    this.emote = null;
  }

  get emoting(): EmoteName | null {
    return this.emote?.name ?? null;
  }

  private applyEmote(dt: number): void {
    const e = this.emote;
    if (!e) return;
    e.t += dt;
    const pose = emotePose(e.name, e.t);
    if (!pose) {
      this.emote = null;
      return;
    }
    if (!this.detailed) {
      this.liteArms[0]!.rotation.x = pose.shoulderLx;
      this.liteArms[1]!.rotation.x = pose.shoulderRx;
      return;
    }
    this.shoulderL.rotation.x = pose.shoulderLx;
    this.shoulderL.rotation.z = pose.shoulderLz;
    this.shoulderR.rotation.x = pose.shoulderRx;
    this.shoulderR.rotation.z = pose.shoulderRz;
    this.elbowL.rotation.x = pose.elbowL;
    this.elbowR.rotation.x = pose.elbowR;
    this.torso.rotation.x = pose.torsoX + (this.look.stoop ?? 0);
    this.torso.rotation.y = pose.torsoY;
    this.head.rotation.x = pose.headX;
    this.head.rotation.z = pose.headZ;
    this.full!.position.y += pose.bob;
  }

  /** Swing in progress (see playAttack). */
  private attack: { kind: string; t: number; dur: number; stick: boolean } | null = null;

  /**
   * Cartoon attack pose on top of the walk cycle: 'punch1' (right), 'punch2' (left), 'punch3'
   * (big two-armed), 'kick' (right leg), 'heavy' (overhead swing, e.g. a lathi). Ends by itself.
   */
  playAttack(kind: 'punch1' | 'punch2' | 'punch3' | 'kick' | 'heavy', stick = false): void {
    const dur = { punch1: 0.32, punch2: 0.34, punch3: 0.55, kick: 0.6, heavy: 1.0 }[kind];
    this.attack = { kind, t: 0, dur, stick: stick && kind !== 'kick' && this.stickMesh !== null };
  }

  private stickMesh: THREE.Group | null = null;
  private guardOn = false;
  private rolling = false;

  /** Shows (or hides) a bamboo lathi in the right hand; swings then use the stick animation. */
  setStick(on: boolean): void {
    if (on && !this.stickMesh) {
      const g = new THREE.Group();
      const bamboo = new THREE.Mesh(STICK_GEO, STICK_MAT);
      bamboo.position.y = 0.3;
      g.add(bamboo);
      for (const y of [-0.15, 0.2, 0.55, 0.9]) {
        const ring = new THREE.Mesh(STICK_RING, STICK_NODE);
        ring.position.y = y;
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
      }
      g.position.set(0, -0.28, 0);
      g.rotation.x = 1.98; // tip points forward and down from the fist
      this.elbowR.add(g);
      this.stickMesh = g;
    }
    if (this.stickMesh && this.stickMesh.parent !== this.elbowR) this.elbowR.add(this.stickMesh);
    if (this.stickMesh) this.stickMesh.visible = on;
  }

  get hasStick(): boolean {
    return this.stickMesh?.visible ?? false;
  }

  /** Hand-guard pose (blocking): forearms raised in front of the face. */
  setGuard(on: boolean): void {
    this.guardOn = on;
  }

  /**
   * Traffic-police hand signal, applied on top of animate(): 'stop' holds the right palm up to the
   * traffic, 'go' sweeps the left arm round in a beckoning arc, 'slow' lowers the palm. `t` is
   * seconds (drives the sweep).
   */
  setSignal(pose: 'stop' | 'go' | 'slow', t = 0): void {
    const sweep = Math.sin(t * 5) * 0.35;
    if (!this.detailed) {
      const arms = this.liteArms;
      if (pose === 'stop') arms[1]!.rotation.x = -1.55;
      else if (pose === 'slow') arms[1]!.rotation.x = -0.9 + sweep * 0.3;
      else arms[0]!.rotation.x = -1.2 + sweep;
      return;
    }
    if (pose === 'stop') {
      this.shoulderR.rotation.x = -1.55;
      this.shoulderR.rotation.z = 0.05;
      this.elbowR.rotation.x = -0.1;
    } else if (pose === 'slow') {
      this.shoulderR.rotation.x = -0.95 + sweep * 0.3;
      this.shoulderR.rotation.z = 0.2;
      this.elbowR.rotation.x = -0.5;
    } else {
      this.shoulderL.rotation.x = -0.5;
      this.shoulderL.rotation.z = -1.15 + sweep * 0.5;
      this.elbowL.rotation.x = -0.3 + sweep * 0.4;
      this.torso.rotation.y = sweep * 0.2;
    }
  }

  /** Dodge-roll tuck: 0 = upright, 1 = one full forward somersault completed. */
  setRoll(u: number): void {
    if (u > 0) {
      this.rolling = true;
      this.inner.rotation.x = u * Math.PI * 2;
      this.inner.position.y = Math.sin(u * Math.PI) * 0.45;
    } else if (this.rolling) {
      this.rolling = false;
      this.inner.rotation.x = 0;
      this.inner.position.y = 0;
    }
  }

  /** Holds a still city-life pose (yoga, bathing, sitting, waving...) on top of the idle; null clears it. */
  setPose(pose: Pose | null): void {
    if (pose === this.pose) return;
    this.pose = pose;
    if (!pose) this.lite.position.y = 0;
  }

  private pose: Pose | null = null;

  private applyPose(): void {
    const pose = this.pose;
    if (!pose) return;
    const lowered = { sit: -0.5, crouch: -0.42, warrior: -0.15, lotus: -0.55 }[pose as string] ?? 0;
    if (!this.detailed) {
      const up = ['pray', 'arms-up', 'tree', 'wave'].includes(pose);
      this.liteArms[0]!.rotation.x = up ? -2.8 : pose === 'bend' ? -0.6 : -0.3;
      this.liteArms[1]!.rotation.x = up ? -2.8 : pose === 'bend' ? -0.6 : -0.3;
      this.liteLegs[0]!.rotation.x = this.liteLegs[1]!.rotation.x = lowered ? -1.3 : 0;
      this.lite.position.y = lowered;
      return;
    }
    const sh = (l: number, r: number, lz = -0.04, rz = 0.04) => {
      this.shoulderL.rotation.set(l, 0, lz);
      this.shoulderR.rotation.set(r, 0, rz);
    };
    const legs = (hl: number, hr: number, kl: number, kr: number) => {
      this.hipL.rotation.x = hl;
      this.hipR.rotation.x = hr;
      this.kneeL.rotation.x = kl;
      this.kneeR.rotation.x = kr;
    };
    this.full!.position.y = lowered;
    switch (pose) {
      case 'pray':
        sh(-1.2, -1.2, 0.25, -0.25);
        this.elbowL.rotation.x = this.elbowR.rotation.x = -1.7;
        this.head.rotation.x = 0.25;
        break;
      case 'bend':
        this.torso.rotation.x = 0.95;
        sh(-0.6, -0.6);
        this.elbowL.rotation.x = this.elbowR.rotation.x = -0.5;
        break;
      case 'crouch':
        legs(-1.2, -1.2, 1.9, 1.9);
        this.torso.rotation.x = 0.35;
        sh(-0.9, -0.9);
        this.elbowL.rotation.x = this.elbowR.rotation.x = -0.8;
        break;
      case 'sit':
      case 'lotus':
        legs(-1.5, -1.5, 1.5, 1.5);
        sh(-0.4, -0.4);
        this.elbowL.rotation.x = this.elbowR.rotation.x = -0.9;
        break;
      case 'tree':
        legs(0, -0.5, 0, 1.9);
        sh(-3.0, -3.0, 0.2, -0.2);
        this.elbowL.rotation.x = this.elbowR.rotation.x = 0;
        break;
      case 'arms-up':
        sh(-3.1, -3.1, 0.1, -0.1);
        this.elbowL.rotation.x = this.elbowR.rotation.x = 0;
        this.torso.rotation.x = -0.1;
        break;
      case 'warrior':
        legs(-0.55, 0.45, 0.9, 0.05);
        sh(0, 0, -1.5, 1.5);
        this.elbowL.rotation.x = this.elbowR.rotation.x = 0;
        break;
      case 'water':
        sh(-0.2, -1.1);
        this.elbowR.rotation.x = -0.7;
        this.torso.rotation.x = 0.15;
        break;
      case 'wave':
        sh(-0.1, -2.7);
        this.elbowR.rotation.x = -0.4 + Math.sin(this.clock * 8) * 0.5;
        break;
    }
  }

  private applyGuard(): void {
    if (!this.guardOn || this.attack) return;
    if (!this.detailed) {
      this.liteArms[0]!.rotation.x = this.liteArms[1]!.rotation.x = -1.3;
      return;
    }
    this.shoulderL.rotation.x = this.shoulderR.rotation.x = -1.35;
    this.shoulderL.rotation.z = 0.3;
    this.shoulderR.rotation.z = -0.3;
    this.elbowL.rotation.x = this.elbowR.rotation.x = -1.9;
    this.torso.rotation.x = 0.16;
  }

  get attacking(): boolean {
    return this.attack !== null;
  }

  private applyAttack(dt: number): void {
    const a = this.attack;
    if (!a) return;
    a.t += dt;
    const u = Math.min(1, a.t / a.dur);
    // -0.3 (wind-up) .. 1 (fully extended) .. 0 (recovered)
    const amp =
      u < 0.35
        ? -0.3 * (u / 0.35)
        : u < 0.6
          ? -0.3 + 1.3 * ((u - 0.35) / 0.25)
          : 1 - (u - 0.6) / 0.4;
    if (!this.detailed) {
      const arm = a.kind === 'punch2' ? 0 : 1;
      if (a.stick) this.liteArms[1]!.rotation.x = -amp * 2.4;
      else if (a.kind === 'kick') this.liteLegs[1]!.rotation.x = -amp * 1.3;
      else if (a.kind === 'heavy' || a.kind === 'punch3') {
        this.liteArms[0]!.rotation.x = -amp * 2;
        this.liteArms[1]!.rotation.x = -amp * 2;
      } else this.liteArms[arm]!.rotation.x = -amp * 1.7;
    } else if (a.stick) {
      // One-handed overhead chop with the lathi.
      const lift = u < 0.4 ? -(u / 0.4) * 2.5 : -2.5 + ((u - 0.4) / 0.25) * 2.3;
      this.shoulderR.rotation.x = u < 0.65 ? lift : -0.2 * (1 - (u - 0.65) / 0.35);
      this.elbowR.rotation.x = -0.35;
      this.torso.rotation.y = u > 0.4 && u < 0.7 ? -0.35 : 0;
      this.torso.rotation.x = 0.05 + (u > 0.4 && u < 0.7 ? 0.3 : 0);
    } else {
      switch (a.kind) {
        case 'punch1':
        case 'punch2': {
          const sh = a.kind === 'punch1' ? this.shoulderR : this.shoulderL;
          const el = a.kind === 'punch1' ? this.elbowR : this.elbowL;
          sh.rotation.x = -amp * 1.6;
          el.rotation.x = -(1.3 - Math.max(0, amp) * 1.2);
          this.torso.rotation.y = (a.kind === 'punch1' ? -1 : 1) * amp * 0.35;
          break;
        }
        case 'punch3':
          this.shoulderL.rotation.x = this.shoulderR.rotation.x = -amp * 1.9;
          this.elbowL.rotation.x = this.elbowR.rotation.x = -(1.0 - Math.max(0, amp) * 0.9);
          this.torso.rotation.x = 0.1 + Math.max(0, amp) * 0.3;
          break;
        case 'kick':
          this.hipR.rotation.x = -amp * 1.35;
          this.kneeR.rotation.x = Math.max(0, 0.9 - Math.max(0, amp) * 0.9);
          this.torso.rotation.x = -Math.max(0, amp) * 0.18;
          break;
        case 'heavy': {
          // Lift both arms overhead, then chop down and forward.
          const lift = u < 0.4 ? -(u / 0.4) * 2.7 : -2.7 + ((u - 0.4) / 0.25) * 2.4;
          const v = u < 0.65 ? lift : -0.3 * (1 - (u - 0.65) / 0.35);
          this.shoulderL.rotation.x = this.shoulderR.rotation.x = v;
          this.elbowL.rotation.x = this.elbowR.rotation.x = -0.3;
          this.torso.rotation.x = 0.05 + (u > 0.4 && u < 0.7 ? 0.35 : 0);
          break;
        }
      }
    }
    if (a.t >= a.dur) this.attack = null;
  }

  /** Cartoon tumble: 0 standing .. 1 lying on their back. */
  setFall(amount: number): void {
    this.inner.rotation.x = -amount * 1.45;
    this.inner.position.y = amount * 0.18;
  }

  /** World position of the head (for speech bubbles). */
  headPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.set(
      this.root.position.x,
      this.root.position.y + 1.95 * this.look.height,
      this.root.position.z,
    );
  }
}
