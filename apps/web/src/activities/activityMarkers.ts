import * as THREE from 'three';
import { makeBeacon } from '../missions/markers';
import type { Pt } from './common';

type Beacon = ReturnType<typeof makeBeacon>;

/** A pool of identical beacons, shown only while within `range` of the player. */
export class BeaconPool {
  readonly group = new THREE.Group();
  private readonly items: Beacon[] = [];

  constructor(
    count: number,
    color: number,
    radius: number,
    gem: boolean,
    private readonly range = 230,
  ) {
    for (let i = 0; i < count; i++) {
      const b = makeBeacon(color, radius, gem);
      b.beam.scale.y = 0.35;
      b.beam.position.y = 7;
      this.items.push(b);
      this.group.add(b.group);
    }
  }

  /** Places beacon i (null hides it); `from` culls far ones. */
  set(i: number, p: Pt | null, from?: Pt): void {
    const b = this.items[i];
    if (!b) return;
    const near = p && (!from || Math.hypot(p.x - from.x, p.z - from.z) <= this.range);
    b.group.visible = !!near;
    if (p) b.group.position.set(p.x, 0, p.z);
  }

  /** Spin the gems. */
  update(t: number): void {
    for (const b of this.items) if (b.gem) b.gem.rotation.y = t * 1.6;
  }
}

const mat = (c: number, o = 1) =>
  new THREE.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o });

/** A small petrol pump with a canopy, drawn beside the road at (x, z). */
export function buildPump(x: number, z: number, repair = false): THREE.Group {
  const g = new THREE.Group();
  const base = repair ? 0xd98a2b : 0xd9362b;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.6), mat(base));
  post.position.y = 0.85;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), mat(0x222a30));
  screen.position.set(0, 1.25, 0.33);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.25, 3),
    mat(repair ? 0x7a5a30 : 0xf3efe2),
  );
  roof.position.y = 4;
  for (const sx of [-1.8, 1.8]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4, 6), mat(0x8a8f96));
    leg.position.set(sx, 2, 1.2);
    g.add(leg);
  }
  g.add(post, screen, roof);
  g.position.set(x, 0, z);
  return g;
}

/** A translucent car shape that replays the best run. */
export function buildGhost(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({
    color: 0x66d9ff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    toneMapped: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4.1), m);
  body.position.y = 0.6;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 2), m);
  cab.position.set(0, 1.2, -0.2);
  g.add(body, cab);
  g.visible = false;
  return g;
}
