import RAPIER from '@dimforge/rapier3d-compat';
import { computeDrive, type DriveInput } from './driveModel';
import type { VehicleSpec } from './vehicleSpecs';

const WHEEL_DIR = { x: 0, y: -1, z: 0 };
const WHEEL_AXLE = { x: -1, y: 0, z: 0 };

/** Rapier raycast-vehicle: chassis rigid body + wheel controller, no rendering. */
export class VehiclePhysics {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly controller: RAPIER.DynamicRayCastVehicleController;
  input: DriveInput = { throttle: 0, steer: 0, handbrake: true };
  private steer = 0;
  /** Engine power multiplier (1 = normal; a wrecked body drops it, see feel/damageTiers.ts). */
  powerScale = 1;

  constructor(
    private readonly world: RAPIER.World,
    readonly spec: VehicleSpec,
    position: { x: number; y: number; z: number },
    heading: number,
  ) {
    const s = spec;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z)
        .setRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) })
        .setAdditionalMassProperties(s.mass, { x: 0, y: s.comY, z: 0 }, s.inertia, {
          x: 0,
          y: 0,
          z: 0,
          w: 1,
        })
        .setLinearDamping(0.05)
        .setAngularDamping(0.8)
        .setCanSleep(false)
        // Two-wheelers stay upright: only yaw (turning) is free.
        .enabledRotations(!s.lockTilt, true, !s.lockTilt),
    );
    // Density 0: all mass comes from the additional mass properties above.
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(s.half.x, s.half.y, s.half.z).setDensity(0).setFriction(0.4),
      this.body,
    );

    this.controller = world.createVehicleController(this.body);
    this.controller.indexUpAxis = 1;
    this.controller.setIndexForwardAxis = 2;
    s.wheels.forEach((w, i) => {
      const c = this.controller;
      c.addWheel(
        { x: w.x, y: s.wheelY, z: w.z },
        WHEEL_DIR,
        WHEEL_AXLE,
        s.suspension.rest,
        s.wheelRadius,
      );
      c.setWheelSuspensionStiffness(i, s.suspension.stiffness);
      c.setWheelSuspensionCompression(i, s.suspension.compression);
      c.setWheelSuspensionRelaxation(i, s.suspension.relaxation);
      c.setWheelMaxSuspensionTravel(i, s.suspension.maxTravel);
      c.setWheelMaxSuspensionForce(i, s.suspension.maxForce);
      c.setWheelFrictionSlip(i, s.frictionSlip);
      c.setWheelSideFrictionStiffness(i, s.sideFriction);
    });
  }

  /** Unit vector of the body's forward (+z) axis in world space. */
  forward(): { x: number; y: number; z: number } {
    return this.rotate(0, 0, 1);
  }

  /** Unit vector of the body's up (+y) axis in world space. */
  up(): { x: number; y: number; z: number } {
    return this.rotate(0, 1, 0);
  }

  /** Signed speed along the forward axis (m/s). */
  forwardSpeed(): number {
    const v = this.body.linvel();
    const f = this.forward();
    return v.x * f.x + v.y * f.y + v.z * f.z;
  }

  /** Heading angle: forward = (sin h, 0, cos h). */
  heading(): number {
    const f = this.forward();
    return Math.atan2(f.x, f.z);
  }

  wheelsOnGround(): number {
    let n = 0;
    for (let i = 0; i < this.spec.wheels.length; i++) if (this.controller.wheelIsInContact(i)) n++;
    return n;
  }

  /** Call before each physics sub-step. h is the sub-step length. */
  step(h: number): void {
    const s = this.spec;
    const fwd = this.forwardSpeed();
    const out = computeDrive(s, this.input, fwd, this.steer, h);
    this.steer = out.steer;

    const c = this.controller;
    const drivenCount = s.wheels.filter((w) => w.drive).length || 1;
    s.wheels.forEach((w, i) => {
      // Rapier's positive steering turns left; our convention (and DriveInput) is positive = right.
      c.setWheelSteering(i, w.steer ? -out.steer : 0);
      c.setWheelEngineForce(i, w.drive ? out.engine * (2 / drivenCount) * this.powerScale : 0);
      c.setWheelBrake(i, out.brake + (w.drive ? out.handbrake : 0));
      // Handbrake loosens the driven tyres so the vehicle can slide.
      if (w.drive)
        c.setWheelFrictionSlip(
          i,
          s.frictionSlip * (this.input.handbrake ? s.handbrakeSlipScale : 1),
        );
    });
    c.updateVehicle(h);

    // Downforce: more grip at speed.
    const v = this.body.linvel();
    const speed2 = v.x * v.x + v.y * v.y + v.z * v.z;
    this.body.applyImpulse({ x: 0, y: -s.downforce * speed2 * h, z: 0 }, true);

    if (s.lockTilt) this.stabiliseTwoWheeler(out.steer, h);

    // Arcade anti-roll: torque nudging the body's up axis back towards world up, with damping
    // on the roll/pitch rates. Only while at least two wheels touch the ground.
    if (!s.lockTilt && this.wheelsOnGround() >= 2) {
      const u = this.up();
      const av = this.body.angvel();
      const k = s.antiRoll;
      this.body.applyTorqueImpulse(
        { x: (u.z * k - av.x * k * 0.015) * h, y: 0, z: (-u.x * k - av.z * k * 0.015) * h },
        true,
      );
    }
  }

  /**
   * Two-wheelers have no track width, so the raycast tyres alone give a slow constant yaw drift
   * and unreliable steering. Arcade assist: follow the single-track (bicycle) model's yaw rate
   * for the current steering angle and bleed off sideways sliding.
   */
  private stabiliseTwoWheeler(steer: number, h: number): void {
    const wheels = this.spec.wheels;
    const front = wheels.find((w) => w.steer);
    const rear = wheels.find((w) => w.drive);
    if (!front || !rear || front === rear) return;
    const wheelbase = Math.max(0.5, Math.abs(front.z - rear.z));
    const v = this.forwardSpeed();
    const target = Math.max(-2, Math.min(2, (-v * Math.tan(steer)) / wheelbase));
    const av = this.body.angvel();
    const grounded = this.wheelsOnGround() >= 1;
    if (grounded) {
      this.body.setAngvel(
        { x: av.x, y: av.y + (target - av.y) * Math.min(1, 10 * h), z: av.z },
        true,
      );
      // Keel: remove sideways velocity (right axis = -x in body space).
      const f = this.forward();
      const lin = this.body.linvel();
      const rx = -f.z;
      const rz = f.x;
      const side = lin.x * rx + lin.z * rz;
      const k = Math.min(1, 8 * h);
      this.body.setLinvel({ x: lin.x - rx * side * k, y: lin.y, z: lin.z - rz * side * k }, true);
    }
  }

  dispose(): void {
    this.world.removeVehicleController(this.controller);
    this.world.removeRigidBody(this.body);
  }

  private rotate(x: number, y: number, z: number): { x: number; y: number; z: number } {
    const q = this.body.rotation();
    // v' = v + 2w(q x v) + 2 q x (q x v)
    const cx = q.y * z - q.z * y;
    const cy = q.z * x - q.x * z;
    const cz = q.x * y - q.y * x;
    return {
      x: x + 2 * (q.w * cx + q.y * cz - q.z * cy),
      y: y + 2 * (q.w * cy + q.z * cx - q.x * cz),
      z: z + 2 * (q.w * cz + q.x * cy - q.y * cx),
    };
  }
}
