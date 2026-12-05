import * as THREE from 'three';

const PER_BURST = 36;
const MAX_BURSTS = 10;
const LIFE = 1.8;
const GRAVITY = 7;

/**
 * GPU-cheap fireworks: one additive `Points` object holding a fixed pool of bursts. The CPU only
 * moves a few hundred floats per frame; nothing is allocated while playing.
 */
export class Fireworks {
  readonly points: THREE.Points;
  private readonly pos = new Float32Array(MAX_BURSTS * PER_BURST * 3);
  private readonly vel = new Float32Array(MAX_BURSTS * PER_BURST * 3);
  private readonly col = new Float32Array(MAX_BURSTS * PER_BURST * 3);
  private readonly age = new Float32Array(MAX_BURSTS).fill(LIFE + 1);
  private readonly tints = new Float32Array(MAX_BURSTS * 3).fill(1);
  private next = 0;
  private readonly geo = new THREE.BufferGeometry();

  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(
      this.geo,
      new THREE.PointsMaterial({
        size: 0.9,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.hideAll();
  }

  private hideAll(): void {
    this.pos.fill(0);
    this.col.fill(0);
  }

  /** Number of bursts that are still alive. */
  get active(): number {
    let n = 0;
    for (const a of this.age) if (a < LIFE) n++;
    return n;
  }

  /** Starts a burst at a world position (re-uses the oldest slot when the pool is full). */
  burst(
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
    rng = Math.random,
  ): void {
    const b = this.next;
    this.next = (this.next + 1) % MAX_BURSTS;
    this.age[b] = 0;
    const c = new THREE.Color(color);
    this.tints[b * 3] = c.r;
    this.tints[b * 3 + 1] = c.g;
    this.tints[b * 3 + 2] = c.b;
    for (let i = 0; i < PER_BURST; i++) {
      const k = (b * PER_BURST + i) * 3;
      // Random direction on a sphere, speed 8..14 m/s.
      const u = rng() * 2 - 1;
      const t = rng() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = 8 + rng() * 6;
      this.vel[k] = Math.cos(t) * s * sp;
      this.vel[k + 1] = u * sp;
      this.vel[k + 2] = Math.sin(t) * s * sp;
      this.pos[k] = x;
      this.pos[k + 1] = y;
      this.pos[k + 2] = z;
      this.col[k] = c.r;
      this.col[k + 1] = c.g;
      this.col[k + 2] = c.b;
    }
    this.points.visible = true;
  }

  update(dt: number): void {
    if (!this.points.visible) return;
    let alive = false;
    for (let b = 0; b < MAX_BURSTS; b++) {
      if (this.age[b]! >= LIFE) continue;
      this.age[b]! += dt;
      const fade = Math.max(0, 1 - this.age[b]! / LIFE);
      if (this.age[b]! >= LIFE) {
        for (let i = 0; i < PER_BURST; i++) {
          const k = (b * PER_BURST + i) * 3;
          this.col[k] = this.col[k + 1] = this.col[k + 2] = 0;
        }
        continue;
      }
      alive = true;
      for (let i = 0; i < PER_BURST; i++) {
        const k = (b * PER_BURST + i) * 3;
        this.vel[k + 1]! -= GRAVITY * dt;
        this.vel[k]! *= 1 - 0.8 * dt;
        this.vel[k + 2]! *= 1 - 0.8 * dt;
        this.pos[k]! += this.vel[k]! * dt;
        this.pos[k + 1]! += this.vel[k + 1]! * dt;
        this.pos[k + 2]! += this.vel[k + 2]! * dt;
        // Fade by dimming the colour (additive blending: black = invisible).
        const f = fade * fade;
        this.col[k] = f * this.tints[b * 3]!;
        this.col[k + 1] = f * this.tints[b * 3 + 1]!;
        this.col[k + 2] = f * this.tints[b * 3 + 2]!;
      }
    }
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.color!.needsUpdate = true;
    if (!alive) this.points.visible = false;
  }

  dispose(): void {
    this.geo.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
