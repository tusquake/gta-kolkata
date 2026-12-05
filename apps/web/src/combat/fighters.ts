import * as THREE from 'three';
import { CharacterModel } from '../characters/characterModel';
import type { Pedestrian } from '../npc/pedestrians';
import type { PhysicsWorld } from '../physics/physicsWorld';
import { groundHeightAt } from '../world/terrain';
import { FighterBrain, type FighterKind } from './fighterBrain';

let nextId = 0;
const starGeo = new THREE.OctahedronGeometry(0.09);
const starMat = new THREE.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false });
const warnMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
const warnBar = new THREE.BoxGeometry(0.1, 0.3, 0.1);
const warnDot = new THREE.BoxGeometry(0.1, 0.1, 0.1);

/** One street fighter: brain + a procedural body that walks straight at the player (with a wall check). */
export class Fighter {
  readonly id = `fighter-${nextId++}`;
  readonly brain: FighterBrain;
  readonly model: CharacterModel;
  /** The pedestrian this fighter was made from (provoked bystander), if any. */
  readonly ped?: Pedestrian;
  x: number;
  z: number;
  y = 0;
  heading = 0;
  private kx = 0;
  private kz = 0;
  private fall = 0;
  private prevMode = '';
  private readonly dizzy = new THREE.Group();
  /** Red "!" over the head while a punch winds up: block (;) or dodge (') in time. */
  private readonly warn = new THREE.Group();
  /** Seconds spent trying to walk without being able to (boxed in by walls). */
  stuck = 0;
  /** Encounter this fighter belongs to (for "street fight won"). */
  encounter = -1;

  constructor(
    readonly kind: FighterKind,
    x: number,
    z: number,
    model: CharacterModel,
    ped?: Pedestrian,
    angry?: boolean,
  ) {
    this.brain = new FighterBrain(kind, angry);
    this.model = model;
    this.ped = ped;
    this.x = x;
    this.z = z;
    this.y = groundHeightAt(x, z) + 0.1;
    this.model.setDetail(true);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(starGeo, starMat);
      m.position.set(
        Math.cos((i * Math.PI * 2) / 3) * 0.25,
        0,
        Math.sin((i * Math.PI * 2) / 3) * 0.25,
      );
      this.dizzy.add(m);
    }
    this.dizzy.visible = false;
    this.dizzy.position.y = 2.1;
    this.model.root.add(this.dizzy);
    const bar = new THREE.Mesh(warnBar, warnMat);
    bar.position.y = 0.12;
    const dot = new THREE.Mesh(warnDot, warnMat);
    this.warn.add(bar, dot);
    this.warn.visible = false;
    this.warn.position.y = 2.35;
    this.model.root.add(this.warn);
    this.place();
  }

  static make(
    kind: FighterKind,
    x: number,
    z: number,
    rng: () => number,
    ped?: Pedestrian,
  ): Fighter {
    const skin = [0xb87c52, 0x9c6b46, 0xc99068][Math.floor(rng() * 3)]!;
    const model =
      kind === 'cop'
        ? new CharacterModel(0xb8a070, skin, 0x3b3b2e)
        : kind === 'goon'
          ? new CharacterModel(0x6b1d1d, skin, 0x1c1c22)
          : CharacterModel.random(rng);
    return new Fighter(kind, x, z, model, ped, kind !== 'goon');
  }

  /** Knockback away from (fromX, fromZ), `metres` of slide. */
  push(fromX: number, fromZ: number, metres: number): void {
    const d = Math.hypot(this.x - fromX, this.z - fromZ) || 1;
    this.kx = ((this.x - fromX) / d) * metres * 6;
    this.kz = ((this.z - fromZ) / d) * metres * 6;
  }

  distanceTo(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z);
  }

  /** Advances the fighter; returns true on the frame its punch lands (reach is re-checked here). */
  update(
    dt: number,
    player: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    ignore: import('@dimforge/rapier3d-compat').RigidBody | undefined,
    playerAlive: boolean,
  ): boolean {
    const dist = this.distanceTo(player.x, player.z);
    const step = this.brain.update(dt, dist, playerAlive);
    const toX = player.x - this.x;
    const toZ = player.z - this.z;
    let speed = 0;
    if (step.move !== 'none') {
      const dir = step.move === 'toward' ? 1 : -1;
      const base = Math.atan2(toX, toZ) + (dir < 0 ? Math.PI : 0);
      const stride = this.brain.profile.speed * (dir < 0 ? 1.15 : 1) * dt;
      // Try straight ahead, then swerve either way around obstacles.
      for (const off of [0, 0.7, -0.7, 1.4, -1.4]) {
        const h = base + off;
        const hit = physics.castRay(
          { x: this.x, y: this.y + 0.7, z: this.z },
          { x: Math.sin(h), y: 0, z: Math.cos(h) },
          stride + 0.7,
          ignore,
        );
        if (hit === null) {
          this.x += Math.sin(h) * stride;
          this.z += Math.cos(h) * stride;
          this.heading = h + (dir < 0 ? Math.PI : 0);
          speed = this.brain.profile.speed;
          break;
        }
      }
    } else if (!this.brain.defeated && dist < 12) {
      this.heading = Math.atan2(toX, toZ);
    }
    // Knockback slide.
    if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) {
      this.x += this.kx * dt;
      this.z += this.kz * dt;
      const k = Math.exp(-7 * dt);
      this.kx *= k;
      this.kz *= k;
    }
    // Stay on the player's level when close (stairs, bridge), else on the flat ground.
    const targetY = dist < 10 ? player.y - 0.8 : groundHeightAt(this.x, this.z) + 0.1;
    this.y += (targetY - this.y) * Math.min(1, 8 * dt);

    this.stuck = step.move !== 'none' && speed === 0 ? this.stuck + dt : 0;
    const mode = this.brain.mode;
    if (mode === 'windup' && this.prevMode !== 'windup') this.model.playAttack('punch3');
    this.prevMode = mode;
    const wantFall = mode === 'down' ? 1 : mode === 'stunned' ? 0.3 : 0;
    this.fall += (wantFall - this.fall) * Math.min(1, 10 * dt);
    this.model.setFall(this.fall);
    this.dizzy.visible = mode === 'down' || (mode === 'stunned' && this.kind === 'cop');
    this.dizzy.rotation.y += dt * 5;
    const tele = this.brain.telegraph;
    this.warn.visible = tele > 0;
    this.warn.scale.setScalar(0.8 + 0.5 * tele);
    this.model.animate(dt, mode === 'flee' ? 5 : speed, false);
    this.place();
    return step.strike && dist <= this.brain.profile.reach + 0.5;
  }

  private place(): void {
    const r = this.model.root;
    r.position.set(this.x, this.y, this.z);
    r.rotation.y = this.heading;
  }
}

/** The set of live fighters plus their scene group. */
export class Fighters {
  readonly group = new THREE.Group();
  readonly list: Fighter[] = [];

  constructor(private readonly rng: () => number = Math.random) {
    this.group.name = 'fighters';
  }

  spawn(kind: FighterKind, x: number, z: number, ped?: Pedestrian): Fighter {
    const f = Fighter.make(kind, x, z, this.rng, ped);
    this.group.add(f.model.root);
    this.list.push(f);
    return f;
  }

  remove(f: Fighter): void {
    this.group.remove(f.model.root);
    const i = this.list.indexOf(f);
    if (i >= 0) this.list.splice(i, 1);
  }

  count(kind: FighterKind): number {
    return this.list.filter((f) => f.kind === kind && !f.brain.defeated).length;
  }

  clear(kind?: FighterKind): Fighter[] {
    const gone = this.list.filter((f) => !kind || f.kind === kind);
    gone.forEach((f) => this.remove(f));
    return gone;
  }
}
