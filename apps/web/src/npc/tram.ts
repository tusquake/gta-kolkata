import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { safeSpeed, stepSpeed } from './traffic';

const LINE_Z = 190; // along Park Street
const X_MIN = 80;
const X_MAX = 420;
const STOPS = [130, 250, 370];
/** Tram stop positions (x) and the line's z, for teleports and hints. */
export const TRAM_STOPS: readonly number[] = STOPS;
export const TRAM_LINE_Z = LINE_Z;
const CRUISE = 9;
const LENGTH = 13;

export interface TramEvents {
  onBell?: () => void;
}

/** Original cream-and-teal tram body (forward = +z, length LENGTH). */
function buildTramBody(): THREE.Group {
  const g = new THREE.Group();
  const add = (
    color: number,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    emissive = 0,
  ) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.6,
        metalness: 0.15,
        emissive,
        emissiveIntensity: emissive ? 0.8 : 0,
      }),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(0x1d6e7a, 2.6, 0.9, LENGTH, 0, 0.85, 0); // lower body
  add(0xe9e4d2, 2.6, 1.2, LENGTH, 0, 1.9, 0); // upper body
  add(0xf29a1f, 2.64, 0.12, LENGTH + 0.05, 0, 1.28, 0); // stripe
  add(0x1b2630, 2.64, 0.75, LENGTH - 1.4, 0, 2.05, 0); // window band
  add(0x1b2630, 2.2, 0.75, LENGTH + 0.05, 0, 2.05, 0);
  add(0x2c3b3e, 2.4, 0.18, LENGTH - 0.4, 0, 2.62, 0); // roof
  add(0xfff1c4, 0.5, 0.3, 0.08, 0, 1.0, LENGTH / 2 + 0.02, 0xffe9a8); // headlamp
  add(0x111111, 1.5, 0.35, 0.06, 0, 2.5, LENGTH / 2 + 0.03, 0xffb300); // destination board
  add(0x111111, 1.5, 0.35, 0.06, 0, 2.5, -LENGTH / 2 - 0.03, 0xffb300);
  add(0x3a3a3a, 2.2, 0.3, 2.2, 0, 0.2, 4); // bogies
  add(0x3a3a3a, 2.2, 0.3, 2.2, 0, 0.2, -4);
  const pole = add(0x2a2a2a, 0.08, 3.6, 0.08, 0, 4.3, -0.5); // trolley pole up to the wire
  pole.rotation.x = 0.15;
  return g;
}

/** Rails, sleepers, overhead wire and stop shelters along the tram line. */
function buildLine(): THREE.Group {
  const g = new THREE.Group();
  const len = X_MAX - X_MIN;
  const rail = new THREE.MeshStandardMaterial({ color: 0x8c9096, metalness: 0.8, roughness: 0.4 });
  for (const dz of [-0.72, 0.72]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.1), rail);
    r.position.set((X_MIN + X_MAX) / 2, 0.12, LINE_Z + dz);
    g.add(r);
  }
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.06, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 1 }),
    Math.floor(len / 1.6),
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < sleepers.count; i++) {
    m.makeTranslation(X_MIN + i * 1.6, 0.1, LINE_Z);
    sleepers.setMatrixAt(i, m);
  }
  g.add(sleepers);

  // Overhead wire with support poles every 24 m.
  const pts: number[] = [X_MIN, 6.4, LINE_Z, X_MAX, 6.4, LINE_Z];
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x30343a,
    metalness: 0.5,
    roughness: 0.6,
  });
  const poles: THREE.Mesh[] = [];
  for (let x = X_MIN; x <= X_MAX; x += 24) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7.2, 0.16), poleMat);
      p.position.set(x, 3.6, LINE_Z + s * 8.6);
      p.castShadow = true;
      poles.push(p);
      g.add(p);
      pts.push(x, 7, LINE_Z + s * 8.6, x, 6.4, LINE_Z);
    }
  }
  const wire = new THREE.BufferGeometry();
  wire.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(wire, new THREE.LineBasicMaterial({ color: 0x15171a })));

  // Simple stop shelters.
  for (const x of STOPS) {
    const shelter = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.15, 2),
      new THREE.MeshStandardMaterial({ color: 0x1d6e7a }),
    );
    roof.position.set(0, 2.8, 0);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(6, 2.4, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xcfd8dc, transparent: true, opacity: 0.55 }),
    );
    back.position.set(0, 1.4, 0.9);
    shelter.add(roof, back);
    shelter.position.set(x, 0, LINE_Z + 9.4);
    g.add(shelter);
  }
  return g;
}

/** Tram running back and forth along Park Street, stopping at three stops. Rideable. */
export class Tram {
  readonly group = new THREE.Group();
  readonly line = buildLine();
  readonly body: RAPIER.RigidBody;
  x = X_MIN + 10;
  dir: 1 | -1 = 1;
  speed = 0;
  private dwell = 3;
  /** Seconds the tram waits at each stop (the timetable lengthens it when service is sparse). */
  dwellSeconds = 7;
  private bellCooldown = 0;
  /** True while the player is riding. */
  occupied = false;

  constructor(
    world: RAPIER.World,
    private readonly events: TramEvents = {},
  ) {
    this.group.add(buildTramBody());
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(1.3, 1.6, LENGTH / 2).setTranslation(0, 1.6, 0),
      this.body,
    );
    this.place();
  }

  get position(): THREE.Vector3 {
    return new THREE.Vector3(this.x, 0, LINE_Z);
  }

  /** Heading angle (forward = (sin h, cos h)): east = pi/2, west = -pi/2. */
  get heading(): number {
    return this.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  }

  /** Name of the next stop for the HUD. */
  get nextStopName(): string {
    const names = ['Maidan', 'Park Street Crossing', 'Science City Road'];
    const ahead = STOPS.filter((s) => (this.dir === 1 ? s > this.x : s < this.x));
    const s = this.dir === 1 ? ahead[0] : ahead[ahead.length - 1];
    return s === undefined ? 'Terminus' : names[STOPS.indexOf(s)]!;
  }

  /** Distance from a point to the tram body (for the "press F to ride" check). */
  distanceTo(x: number, z: number): number {
    const dx = Math.max(Math.abs(x - this.x) - LENGTH / 2, 0);
    return Math.hypot(dx, z - LINE_Z);
  }

  update(dt: number, obstacle: { x: number; z: number } | null): void {
    this.bellCooldown -= dt;
    // Where is the next place to stop (a stop or the end of the line)?
    const targets = [X_MIN + 8, ...STOPS, X_MAX - 8].filter((t) =>
      this.dir === 1 ? t > this.x + 0.5 : t < this.x - 0.5,
    );
    const stopAt = targets.length
      ? this.dir === 1
        ? Math.min(...targets)
        : Math.max(...targets)
      : this.x;
    const dist = Math.abs(stopAt - this.x);

    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = 0;
      if (this.dwell <= 0) {
        if (this.x > X_MAX - 12) this.dir = -1;
        else if (this.x < X_MIN + 12) this.dir = 1;
        if (this.bellCooldown <= 0) this.ring();
      }
    } else {
      let gap = dist;
      if (obstacle) {
        const ahead = (obstacle.x - this.x) * this.dir - LENGTH / 2;
        if (ahead > 0 && ahead < 30 && Math.abs(obstacle.z - LINE_Z) < 3.2) {
          gap = Math.min(gap, ahead);
          if (ahead < 24) this.ring();
        }
      }
      this.speed = stepSpeed(this.speed, Math.min(CRUISE, safeSpeed(gap, 3, 0.6)), dt, 1.2, 3);
      this.x += this.dir * this.speed * dt;
      if (dist < 0.8 && this.speed < 0.6) this.dwell = this.dwellSeconds;
    }
    this.place();
  }

  private ring(): void {
    if (this.bellCooldown > 0) return;
    this.bellCooldown = 5;
    this.events.onBell?.();
  }

  private place(): void {
    this.group.position.set(this.x, 0.05, LINE_Z);
    this.group.rotation.y = this.heading;
    this.body.setNextKinematicTranslation({ x: this.x, y: 0.05, z: LINE_Z });
    const h = this.heading / 2;
    this.body.setNextKinematicRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) });
  }
}
