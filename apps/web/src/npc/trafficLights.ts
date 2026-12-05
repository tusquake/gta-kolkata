import * as THREE from 'three';
import { CROSSING_DEFS, ROUTE_DEFS, type CrossingDef } from './routes';
import type { Route, RouteDef } from './route';

export type LightState = 'green' | 'yellow' | 'red';
/** Seconds each phase lasts. Cars see green/yellow/red; pedestrians may cross only on red. */
export const CYCLE = { green: 14, yellow: 2, red: 12 };
const PERIOD = CYCLE.green + CYCLE.yellow + CYCLE.red;

/** Car-facing light state of a crossing at `time` (offset staggers the crossings). */
export function lightStateAt(time: number, offset: number): LightState {
  const t = (((time + offset) % PERIOD) + PERIOD) % PERIOD;
  if (t < CYCLE.green) return 'green';
  if (t < CYCLE.green + CYCLE.yellow) return 'yellow';
  return 'red';
}

/** Seconds until the light changes to the next phase (pedestrian AI uses this). */
export function timeToChange(time: number, offset: number): number {
  const t = (((time + offset) % PERIOD) + PERIOD) % PERIOD;
  if (t < CYCLE.green) return CYCLE.green - t;
  if (t < CYCLE.green + CYCLE.yellow) return CYCLE.green + CYCLE.yellow - t;
  return PERIOD - t;
}

export interface Crossing {
  index: number;
  route: Route;
  /** Arc length on `route` where the zebra is centred. */
  s: number;
  x: number;
  y: number;
  z: number;
  /** Direction of the road at the crossing and its left normal. */
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  half: number;
  offset: number;
}

const LAMP: Record<LightState, [number, number, number]> = {
  red: [3, 0.25, 0.25],
  yellow: [3, 2.2, 0.1],
  green: [0.25, 3, 0.35],
};

/** Pedestrian crossings with zebra stripes and signal poles; owns the light timing. */
export class TrafficLights {
  readonly crossings: Crossing[] = [];
  readonly group = new THREE.Group();
  private readonly lamps: THREE.InstancedMesh;
  private readonly lampCrossing: number[] = [];
  private last: LightState[] = [];

  constructor(
    routes: Route[],
    defs: RouteDef[] = ROUTE_DEFS,
    crossingDefs: CrossingDef[] = CROSSING_DEFS,
  ) {
    for (const cd of crossingDefs) {
      const route = routes.find((r) => r.id === cd.route);
      const def = defs.find((d) => d.id === cd.route);
      if (!route || !def) continue;
      const a = def.pts[cd.edge]!;
      const b = def.pts[(cd.edge + 1) % def.pts.length]!;
      const s = route.nearestS(a[0] + (b[0] - a[0]) * cd.t, a[1] + (b[1] - a[1]) * cd.t);
      const p = route.at(s);
      const index = this.crossings.length;
      this.crossings.push({ index, route, s, ...p, offset: index * 7 });
    }
    this.group.name = 'crossings';

    // Zebra stripes (instanced) and signal poles/lamps.
    const stripeCount = this.crossings.length * 7;
    const stripes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.03, 1),
      new THREE.MeshStandardMaterial({
        color: 0xf2f2ea,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -6,
      }),
      stripeCount,
    );
    const poles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 3.2, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x30343a, metalness: 0.5, roughness: 0.6 }),
      this.crossings.length * 2,
    );
    this.lamps = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      this.crossings.length * 2,
    );
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let si = 0;
    let pi = 0;
    for (const c of this.crossings) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(c.tx, c.tz));
      for (let k = -3; k <= 3; k++) {
        m.compose(
          new THREE.Vector3(c.x + c.tx * k * 0.95, c.y + 0.1, c.z + c.tz * k * 0.95),
          q,
          new THREE.Vector3(c.half * 2 - 0.4, 1, 0.5),
        );
        stripes.setMatrixAt(si++, m);
      }
      for (const side of [-1, 1]) {
        const px = c.x + c.nx * side * (c.half + 1.1) + c.tx * -2.5;
        const pz = c.z + c.nz * side * (c.half + 1.1) + c.tz * -2.5;
        m.makeTranslation(px, c.y + 1.6, pz);
        poles.setMatrixAt(pi, m);
        m.makeTranslation(px, c.y + 3.3, pz);
        this.lamps.setMatrixAt(pi, m);
        this.lampCrossing.push(c.index);
        pi++;
      }
    }
    poles.castShadow = true;
    this.group.add(stripes, poles, this.lamps);
    this.lamps.setColorAt(0, new THREE.Color()); // allocate instanceColor
  }

  /** Police on point duty (TR03) force a crossing's light; null hands it back to the lamps. */
  private readonly overrides = new Map<number, LightState>();

  setOverride(index: number, state: LightState | null): void {
    if (state) this.overrides.set(index, state);
    else this.overrides.delete(index);
  }

  state(index: number, time: number): LightState {
    const o = this.overrides.get(index);
    if (o) return o;
    const c = this.crossings[index];
    return c ? lightStateAt(time, c.offset) : 'green';
  }

  /** Recolours the lamps when a light changes. */
  update(time: number): void {
    let dirty = false;
    const col = new THREE.Color();
    this.lampCrossing.forEach((ci, i) => {
      const st = this.state(ci, time);
      if (this.last[i] === st) return;
      this.last[i] = st;
      col.setRGB(...LAMP[st]);
      this.lamps.setColorAt(i, col);
      dirty = true;
    });
    if (dirty && this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }
}
