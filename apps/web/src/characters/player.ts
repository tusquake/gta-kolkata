import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CharacterModel } from './characterModel';

const HALF_HEIGHT = 0.45; // capsule cylinder half height
const RADIUS = 0.35;
/** Distance from the capsule centre to the soles of the feet. */
export const FOOT_OFFSET = HALF_HEIGHT + RADIUS;

const WALK_SPEED = 4.3;
const RUN_SPEED = 9.5;
const JUMP_SPEED = 6.5;
const GRAVITY = -22;
const ACCEL = 40; // m/s^2 horizontal (snappy, arcade)

export interface MoveInput {
  /** World-space desired direction, length 0..1. */
  x: number;
  z: number;
  run: boolean;
  jump: boolean;
}

/** On-foot player: Rapier kinematic character controller + procedural model. */
export class Player {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly model = new CharacterModel();
  private readonly kcc: RAPIER.KinematicCharacterController;
  private vel = new THREE.Vector3();
  /** Extra burst velocity (dodge roll); decays by itself. */
  private readonly dash = new THREE.Vector3();
  grounded = false;
  /** Jump strength multiplier (1 = normal; the SUPERJUMP cheat raises it). */
  jumpScale = 1;
  heading = 0;

  constructor(
    private readonly world: RAPIER.World,
    position: { x: number; y: number; z: number },
  ) {
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        position.x,
        position.y,
        position.z,
      ),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS),
      this.body,
    );
    this.kcc = world.createCharacterController(0.02);
    this.kcc.setUp({ x: 0, y: 1, z: 0 });
    this.kcc.enableAutostep(0.35, 0.2, false); // walk up kerbs and low steps
    this.kcc.enableSnapToGround(0.25); // stay glued to ramps/stairs
    this.kcc.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.kcc.setApplyImpulsesToDynamicBodies(true);
    this.kcc.setCharacterMass(70);
    this.model.setDetail(true);
    this.model.root.position.set(position.x, position.y - FOOT_OFFSET, position.z);
  }

  get position(): THREE.Vector3 {
    const t = this.body.translation();
    return new THREE.Vector3(t.x, t.y, t.z);
  }

  get horizontalSpeed(): number {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  /** Moves the capsule via the character controller. Call once per frame before world.step. */
  update(dt: number, input: MoveInput): void {
    const target = input.run ? RUN_SPEED : WALK_SPEED;
    const wantX = input.x * target;
    const wantZ = input.z * target;
    const k = Math.min(1, (ACCEL * dt) / Math.max(target, 0.001));
    this.vel.x += (wantX - this.vel.x) * k;
    this.vel.z += (wantZ - this.vel.z) * k;

    if (this.grounded && input.jump) this.vel.y = JUMP_SPEED * this.jumpScale;
    else if (this.grounded && this.vel.y < 0)
      this.vel.y = -1; // keep pressed onto the ground
    else this.vel.y += GRAVITY * dt;

    this.kcc.computeColliderMovement(this.collider, {
      x: (this.vel.x + this.dash.x) * dt,
      y: this.vel.y * dt,
      z: (this.vel.z + this.dash.z) * dt,
    });
    this.dash.multiplyScalar(Math.exp(-5 * dt));
    this.grounded = this.kcc.computedGrounded();
    const m = this.kcc.computedMovement();
    const p = this.body.translation();
    this.body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });

    if (this.horizontalSpeed > 0.3) {
      const goal = Math.atan2(this.vel.x, this.vel.z);
      let d = goal - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, 14 * dt);
    }
  }

  /** Copies physics state to the model. Call after world.step. */
  sync(dt: number): void {
    const t = this.body.translation();
    this.model.root.position.set(t.x, t.y - FOOT_OFFSET, t.z);
    this.model.root.rotation.y = this.heading;
    this.model.animate(dt, this.horizontalSpeed, !this.grounded);
  }

  /** Hide + disable while the player is inside a vehicle. */
  setActive(active: boolean): void {
    this.body.setEnabled(active);
    this.model.root.visible = active;
    if (!active) this.vel.set(0, 0, 0);
  }

  /** A short burst of speed (metres per second) along (dx, dz), e.g. a dodge roll. */
  startDash(dx: number, dz: number, speed: number): void {
    const l = Math.hypot(dx, dz) || 1;
    this.dash.set((dx / l) * speed, 0, (dz / l) * speed);
  }

  teleport(p: { x: number; y: number; z: number }): void {
    this.body.setTranslation(p, true);
    this.body.setNextKinematicTranslation(p);
    this.vel.set(0, 0, 0);
  }

  dispose(): void {
    this.world.removeCharacterController(this.kcc);
    this.world.removeRigidBody(this.body);
  }
}
