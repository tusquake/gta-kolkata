import * as THREE from 'three';

/** One glowing beacon: translucent beam, ground ring and optional spinning gem. */
export function makeBeacon(color: number, radius: number, withGem: boolean) {
  const group = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 40, 20, 1, true), beamMat);
  beam.position.y = 20;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.85, radius, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  ring.position.y = 0.2;
  group.add(beam, ring);
  let gem: THREE.Mesh | null = null;
  if (withGem) {
    gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55),
      new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    );
    gem.position.y = 1.6;
    group.add(gem);
  }
  group.visible = false;
  return { group, beam, gem };
}

type Beacon = ReturnType<typeof makeBeacon>;

export interface MarkerSpec {
  x: number;
  z: number;
  y?: number;
}

/** Pools of beacons for mission starts, the current objective and collectibles. */
export class MissionMarkers {
  readonly group = new THREE.Group();
  private readonly starts: Beacon[] = [];
  private readonly objective = makeBeacon(0x33e6ff, 6, false);
  private readonly items: Beacon[] = [];

  constructor(startCount: number, maxItems = 8) {
    for (let i = 0; i < startCount; i++) {
      const b = makeBeacon(0xffd23f, 2.6, true);
      this.starts.push(b);
      this.group.add(b.group);
    }
    this.group.add(this.objective.group);
    for (let i = 0; i < maxItems; i++) {
      const b = makeBeacon(0xff7ad9, 1.4, true);
      b.beam.scale.y = 0.18;
      b.beam.position.y = 3.6;
      this.items.push(b);
      this.group.add(b.group);
    }
  }

  /** Shows a start beacon per available mission (null hides that slot). */
  setStarts(points: (MarkerSpec | null)[]): void {
    this.starts.forEach((b, i) => {
      const p = points[i];
      b.group.visible = !!p;
      if (p) b.group.position.set(p.x, p.y ?? 0, p.z);
    });
  }

  setObjective(p: (MarkerSpec & { radius?: number }) | null): void {
    this.objective.group.visible = !!p;
    if (!p) return;
    this.objective.group.position.set(p.x, p.y ?? 0, p.z);
    const s = (p.radius ?? 6) / 6;
    this.objective.group.scale.set(s, 1, s);
  }

  setItems(points: MarkerSpec[]): void {
    this.items.forEach((b, i) => {
      const p = points[i];
      b.group.visible = !!p;
      if (p) b.group.position.set(p.x, p.y ?? 0, p.z);
    });
  }

  update(time: number): void {
    const pulse = 0.18 + Math.sin(time * 3) * 0.06;
    for (const b of [...this.starts, ...this.items, this.objective]) {
      if (!b.group.visible) continue;
      (b.beam.material as THREE.MeshBasicMaterial).opacity = pulse;
      if (b.gem) {
        b.gem.rotation.y = time * 2;
        b.gem.position.y = 1.6 + Math.sin(time * 2.4) * 0.25;
      }
    }
  }
}
