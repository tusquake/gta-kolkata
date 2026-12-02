import * as THREE from 'three';
import type { BoxDef } from '../physics/colliders';
import { Builder, std } from '../world/landmarks/builder';
import { makeBoard } from '../world/landmarks/boards';
import type { GlowSet } from '../world/landmarks/glow';
import { METRO_LINES, METRO_STATIONS, stationById } from './metroData';
import { platformPoint, pathThrough, type Pt } from './metroRide';

const TUBE_W = 9;
const TUBE_H = 5;

/** Surface kiosks (blue-and-white entrances) and the underground tunnels with platforms. */
export class MetroWorld {
  readonly group = new THREE.Group();
  readonly boxes: BoxDef[] = [];

  constructor(glow: GlowSet) {
    this.group.name = 'metro';
    for (const s of METRO_STATIONS) this.buildEntrance(s.id, glow);
    for (const line of METRO_LINES) this.buildTunnel(line.stations, glow);
  }

  private buildEntrance(id: string, glow: GlowSet): void {
    const s = stationById(id)!;
    const b = new Builder(`metro-entrance-${id}`);
    const white = std(0xf1f1ee, 0.7);
    const blue = std(0x1f5fa8, 0.6);
    b.box(white, 3.2, 3.2, 3.2, s.x, 1.6, s.z, true);
    b.box(blue, 3.3, 0.5, 3.3, s.x, 3.45, s.z);
    b.box(blue, 3.3, 0.35, 3.3, s.x, 2.6, s.z);
    b.box(std(0x1b1b1b, 0.9), 1.4, 2.2, 0.2, s.x + (s.x > 0 ? -1.6 : 1.6), 1.1, s.z); // dark stairwell door
    const board = makeBoard(glow, `মেট্রো · ${s.bengali}`, `Metro · ${s.english}`, 4.6, 1.1, {
      bg: '#1f5fa8',
      fg: '#ffffff',
    });
    board.position.set(s.x + (s.x > 0 ? -1.7 : 1.7), 4.3, s.z);
    board.rotation.y = s.x > 0 ? -Math.PI / 2 : Math.PI / 2; // face the road
    b.group.add(board);
    this.group.add(b.group);
    this.boxes.push(...b.boxes);
  }

  /** One concrete tunnel tube along the line, ceiling lights, and a platform at each station. */
  private buildTunnel(stationIds: string[], glow: GlowSet): void {
    const { points } = pathThrough(stationIds);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f45,
      roughness: 1,
      side: THREE.BackSide,
    });
    const up = new THREE.Vector3();
    const lights: Pt[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3(...points[i - 1]!);
      const bpt = new THREE.Vector3(...points[i]!);
      const len = a.distanceTo(bpt);
      const tube = new THREE.Mesh(new THREE.BoxGeometry(TUBE_W, TUBE_H, len + 0.2), tubeMat);
      tube.position.copy(a).add(bpt).multiplyScalar(0.5);
      tube.position.y += 1.0;
      tube.lookAt(bpt.x, bpt.y + 1.0, bpt.z);
      this.group.add(tube);
      for (let d = 3; d < len; d += 7) {
        const t = d / len;
        lights.push([a.x + (bpt.x - a.x) * t, a.y + (bpt.y - a.y) * t, a.z + (bpt.z - a.z) * t]);
      }
    }
    const lamp = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.3, 0.12, 1.6),
      glow.make(0xfff2d0, 2.2, 2.2),
      Math.max(1, lights.length),
    );
    const m = new THREE.Matrix4();
    lights.forEach((p, i) => {
      m.makeTranslation(p[0], p[1] + 3.3, p[2]);
      lamp.setMatrixAt(i, m);
    });
    this.group.add(lamp);
    void up;

    // Platforms (both sides of the track) with a yellow safety edge and the station name.
    for (const id of stationIds) {
      const [x, y, z] = platformPoint(id);
      const st = stationById(id)!;
      for (const side of [-1, 1]) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 16), std(0x8d8a82, 0.9));
        plat.position.set(x + side * 3.1, y - 1.0, z);
        this.group.add(plat);
        const edge = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, 0.05, 16),
          glow.make(0xf2c200, 1, 1),
        );
        edge.position.set(x + side * 1.85, y - 0.47, z);
        this.group.add(edge);
        const board = makeBoard(glow, st.bengali, st.english, 5, 1.1, {
          bg: '#1f5fa8',
          fg: '#ffffff',
        });
        board.position.set(x + side * 4.4, y + 1.6, z);
        board.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.group.add(board);
      }
    }
  }
}
