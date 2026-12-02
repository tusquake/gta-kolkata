import * as THREE from 'three';
import { createTrafficVisual } from '../vehicles/vehicleModels';
import { AUTO, groundOffset } from '../vehicles/vehicleSpecs';

const LANE_Z = 185; // Park Street, the lane beside the tram line
const X_MIN = 75;
const X_MAX = 425;

/** The runaway auto for the chase mission: shuttles along Park Street at a steady clip. */
export class ChaseTarget {
  readonly group = new THREE.Group();
  private readonly visual = createTrafficVisual({ ...AUTO, paint: 0xd32f2f });
  x = 260;
  dir: 1 | -1 = 1;
  speed = 11;
  active = false;

  constructor() {
    this.group.add(this.visual.root);
    this.group.visible = false;
  }

  start(): void {
    this.active = true;
    this.x = 230;
    this.dir = 1;
    this.group.visible = true;
  }

  stop(): void {
    this.active = false;
    this.group.visible = false;
  }

  get position(): THREE.Vector3 {
    return new THREE.Vector3(this.x, 0, LANE_Z);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.x += this.dir * this.speed * dt;
    if (this.x > X_MAX) this.dir = -1;
    if (this.x < X_MIN) this.dir = 1;
    this.visual.root.position.set(this.x, -groundOffset(AUTO) + 0.02, LANE_Z);
    this.visual.root.rotation.y = this.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    this.visual.roll(this.x);
  }
}
