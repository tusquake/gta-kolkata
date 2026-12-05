import type { VehicleSpec } from './vehicleSpecs';

/** Player intent. steer: -1 = left, +1 = right. throttle: -1 = reverse/brake, +1 = accelerate. */
export interface DriveInput {
  throttle: number;
  steer: number;
  handbrake: boolean;
  /** Driving-skill steering assist, 0..0.2 (quicker wheel, more lock kept at speed). */
  assist?: number;
}

export interface DriveOutput {
  /** Force per driven (rear) wheel. */
  engine: number;
  /** Brake applied to every wheel. */
  brake: number;
  /** Extra brake on the rear wheels. */
  handbrake: number;
  /** Steering angle in radians; positive = right. */
  steer: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Pure arcade drive logic: turns pedals/steering into wheel forces.
 * - Opposite pedal while rolling brakes first, then reverses.
 * - Engine force fades out towards top speed.
 * - Steering lock shrinks with speed and the wheel turns at a limited rate.
 */
/** Global pace tuning: road vehicles top out faster and pull harder than their base specs. */
export const TOP_SPEED_BOOST = 1.3;
export const ENGINE_FORCE_BOOST = 1.25;

export function computeDrive(
  spec: VehicleSpec,
  input: DriveInput,
  forwardSpeed: number,
  currentSteer: number,
  dt: number,
): DriveOutput {
  let engine = 0;
  let brake = 0;
  const t = clamp(input.throttle, -1, 1);
  const topSpeed = spec.maxSpeed * TOP_SPEED_BOOST;
  const reverseTop = spec.reverseMaxSpeed * TOP_SPEED_BOOST;
  const force = spec.engineForce * ENGINE_FORCE_BOOST;

  if (t > 0) {
    if (forwardSpeed < -1) brake = spec.brakeForce * t;
    else engine = t * force * (1 - clamp(forwardSpeed / topSpeed, 0, 1));
  } else if (t < 0) {
    if (forwardSpeed > 1) brake = spec.brakeForce * -t;
    else engine = t * force * 0.6 * (1 - clamp(-forwardSpeed / reverseTop, 0, 1));
  } else {
    brake = spec.coastBrake;
  }

  const speedFrac = clamp(Math.abs(forwardSpeed) / topSpeed, 0, 1);
  const assist = clamp(input.assist ?? 0, 0, 0.2);
  const target = clamp(input.steer, -1, 1) * spec.maxSteer * (1 - (0.65 - assist) * speedFrac);
  const maxDelta = spec.steerSpeed * dt * (1 + assist);
  const steer = currentSteer + clamp(target - currentSteer, -maxDelta, maxDelta);

  return { engine, brake, handbrake: input.handbrake ? spec.handbrakeForce : 0, steer };
}
