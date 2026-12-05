import * as THREE from 'three';
import type { BoxDef } from '../../physics/colliders';
import { SITES } from '../constants';
import type { RoadDef } from '../roadData';
import { Ferries } from './ferries';
import { GLOW_GROUP, GlowSet } from './glow';
import { buildPrincepGhat, buildScienceCity, buildStadium, buildVictoria } from './monuments';
import { buildPandals } from './pandal';
import { buildStreetPandals } from './streetPandals';
import { buildSignGeometry, createSignAtlas, type SignPlacement } from './signs';
import { buildIconicA } from './iconicA';
import { buildIconicB } from './iconicB';
import { buildStreetLife } from './streetLife';
import { buildTrees } from './trees';

/** All hand-placed Kolkata landmarks, street life, lamps, neon and ferries. */
export class Landmarks {
  readonly group = new THREE.Group();
  readonly boxes: BoxDef[] = [];
  readonly stalls: { x: number; z: number; type: number }[];
  /** Night-lit materials; other self-lit systems (the Metro) register with it too. */
  readonly glow = new GlowSet();
  private readonly ferries: Ferries;
  private readonly warmLights: THREE.PointLight[] = [];
  private warmLightPower = 1;

  constructor(roads: RoadDef[]) {
    this.group.name = 'landmarks';
    const parts = [
      buildVictoria(this.glow),
      buildStadium(this.glow),
      buildScienceCity(this.glow),
      buildPrincepGhat(),
    ];
    parts.push(...buildIconicA(this.glow), ...buildIconicB(this.glow));
    const pandal = buildPandals(this.glow);
    parts.push(pandal.builder);
    for (const p of parts) {
      this.group.add(p.group);
      this.boxes.push(...p.boxes);
    }

    const street = buildStreetPandals(this.glow, roads);
    this.group.add(street.group);
    this.boxes.push(...street.boxes);

    const life = buildStreetLife(this.glow, roads);
    this.group.add(life.group);
    this.boxes.push(...life.boxes);
    this.stalls = life.stalls;

    const trees = buildTrees(roads, life.stalls);
    this.group.add(trees.group);
    this.boxes.push(...trees.boxes);

    // Name boards on the landmarks, drawn from the shared sign atlas.
    const v = SITES.victoria;
    const s = SITES.scienceCity;
    const st = SITES.stadium;
    const pd = SITES.pandal;
    const named: SignPlacement[] = [
      { label: 10, x: v.x, y: 2.3, z: v.z + 20.2, rotY: 0, w: 14, h: 2.6 },
      {
        label: 11,
        x: SITES.princep.x - 28,
        y: 8.8,
        z: SITES.princep.z + 4.5,
        rotY: 0,
        w: 7,
        h: 1.6,
      },
      { label: 12, x: s.x, y: 8, z: s.z + 28.5, rotY: 0, w: 14, h: 3.4 },
      { label: 15, x: st.x, y: 9.2, z: st.z + 30.2, rotY: 0, w: 16, h: 3.6 },
      { label: 14, x: pd.x, y: 26, z: pd.z + 26.6, rotY: 0, w: 14, h: 3.4 },
      { label: 13, x: pd.x, y: 6.8, z: pd.z + 26.4, rotY: 0, w: 10, h: 1.7 },
    ];
    const signMat = new THREE.MeshBasicMaterial({
      map: createSignAtlas(),
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.glow.track(signMat, 0.55, 1.9, GLOW_GROUP.sign);
    this.group.add(new THREE.Mesh(buildSignGeometry([...life.signs, ...named]), signMat));

    this.ferries = new Ferries(this.glow);
    this.group.add(this.ferries.group);

    // A few real lights where the glow matters most (kept to three for cost).
    for (const [x, y, z, color] of [
      [v.x, 22, v.z + 26, 0xffd9a0],
      [pd.x, 14, pd.z, 0xffb060],
      [SITES.princep.x - 28, 9, SITES.princep.z, 0xffe0b0],
    ] as const) {
      const l = new THREE.PointLight(color, 0, 70, 1.6);
      l.position.set(x, y, z);
      this.group.add(l);
      this.warmLights.push(l);
    }
  }

  /** Power-cut / shop-hours brightness of the street lamps and shop signs (1 = normal). */
  setLampPower(k: number): void {
    this.glow.setGroupScale(GLOW_GROUP.lamp, k);
    this.warmLightPower = k;
  }

  setSignPower(k: number): void {
    this.glow.setGroupScale(GLOW_GROUP.sign, k);
  }

  /** night in 0..1. */
  update(time: number, night: number): void {
    const twinkle = 0.85 + Math.sin(time * 5.1) * 0.08 + Math.sin(time * 13.3) * 0.05;
    this.glow.update(night, twinkle);
    this.ferries.update(time);
    this.warmLights.forEach((l) => (l.intensity = night * 220 * this.warmLightPower));
  }
}
