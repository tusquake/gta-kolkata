import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, initPhysics } from '../physics/physicsWorld';
import { TOP_SPEED_BOOST } from './driveModel';
import { VehiclePhysics } from './vehiclePhysics';
import { TAXI, VEHICLE_SPECS, groundOffset } from './vehicleSpecs';

beforeAll(async () => {
  await initPhysics();
});

/** A taxi on the east bank facing north (-z), driven for `seconds` with fixed input. */
function drive(seconds: number, input: { throttle: number; steer: number; handbrake: boolean }) {
  const phys = new PhysicsWorld();
  const car = new VehiclePhysics(
    phys.world,
    TAXI,
    { x: 100, y: -groundOffset(TAXI) + 0.05, z: 200 },
    Math.PI,
  );
  car.input = input;
  const log: { speed: number; up: number }[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    phys.step(1 / 60, (h) => car.step(h));
    if (i % 30 === 0) log.push({ speed: car.forwardSpeed(), up: car.up().y });
  }
  return { phys, car, log };
}

describe('taxi physics (headless Rapier)', () => {
  it('rests on its suspension without sinking or bouncing away', () => {
    const { car } = drive(3, { throttle: 0, steer: 0, handbrake: true });
    expect(car.wheelsOnGround()).toBe(TAXI.wheels.length);
    expect(car.body.translation().y).toBeGreaterThan(0.5);
    expect(car.body.translation().y).toBeLessThan(1.2);
    expect(Math.abs(car.forwardSpeed())).toBeLessThan(0.3);
  });

  it('accelerates forward, stays upright and respects top speed', () => {
    // 7 s keeps the car on the small test ground even with the faster pace tuning.
    const { car, log } = drive(7, { throttle: 1, steer: 0, handbrake: false });
    const f = car.forward();
    expect(f.z).toBeLessThan(-0.99); // still heading north
    expect(car.body.translation().z).toBeLessThan(200 - 40); // moved forward a good way
    expect(log.every((l) => l.up > 0.97)).toBe(true);
    expect(car.forwardSpeed()).toBeGreaterThan(12);
    expect(car.forwardSpeed()).toBeLessThanOrEqual(TAXI.maxSpeed * TOP_SPEED_BOOST + 1);
  });

  it('turns right for steer = +1 and left for steer = -1', () => {
    // Facing north (-z), the driver's right is +x, so the forward vector swings towards +x.
    const right = drive(2, { throttle: 0.7, steer: 1, handbrake: false }).car;
    const left = drive(2, { throttle: 0.7, steer: -1, handbrake: false }).car;
    expect(right.forward().x).toBeGreaterThan(0.15);
    expect(left.forward().x).toBeLessThan(-0.15);
    expect(right.up().y).toBeGreaterThan(0.95);
  });

  it('reverses when throttle is negative from a standstill', () => {
    const { car } = drive(4, { throttle: -1, steer: 0, handbrake: false });
    expect(car.forwardSpeed()).toBeLessThan(-2);
  });

  it('brakes to a stop when the opposite pedal is pressed', () => {
    const phys = new PhysicsWorld();
    const car = new VehiclePhysics(phys.world, TAXI, { x: 100, y: 0.8, z: 200 }, Math.PI);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    for (let i = 0; i < 360; i++) phys.step(1 / 60, (h) => car.step(h));
    const fast = car.forwardSpeed();
    car.input = { throttle: -1, steer: 0, handbrake: false };
    for (let i = 0; i < 180; i++) phys.step(1 / 60, (h) => car.step(h));
    expect(fast).toBeGreaterThan(10);
    expect(car.forwardSpeed()).toBeLessThan(fast / 2);
  });

  it('cannot be driven into the river', () => {
    const phys = new PhysicsWorld();
    // Start east of the river, heading west (+z forward -> heading -pi/2 makes forward = -x).
    const car = new VehiclePhysics(phys.world, TAXI, { x: 200, y: 0.8, z: 150 }, -Math.PI / 2);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    for (let i = 0; i < 60 * 20; i++) phys.step(1 / 60, (h) => car.step(h));
    expect(car.body.translation().x).toBeGreaterThan(38);
    expect(car.body.translation().y).toBeGreaterThan(-1);
  });

  it('drives up the bridge ramp onto the deck', () => {
    const phys = new PhysicsWorld();
    const car = new VehiclePhysics(phys.world, TAXI, { x: 150, y: 0.8, z: 0 }, -Math.PI / 2);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    let maxY = 0;
    for (let i = 0; i < 60 * 12; i++) {
      phys.step(1 / 60, (h) => car.step(h));
      maxY = Math.max(maxY, car.body.translation().y);
    }
    expect(maxY).toBeGreaterThan(5); // reached deck height (deck top = 5)
    expect(car.body.translation().x).toBeLessThan(60);
  });
});

describe('RAPIER sanity', () => {
  it('is initialised', () => {
    expect(typeof RAPIER.World).toBe('function');
  });
});

describe.each(Object.values(VEHICLE_SPECS))('$name handling', (spec) => {
  const spawn = (heading: number) => {
    const phys = new PhysicsWorld();
    const car = new VehiclePhysics(
      phys.world,
      spec,
      { x: 100, y: -groundOffset(spec) + 0.05, z: 200 },
      heading,
    );
    return { phys, car };
  };
  const run = (n: number, phys: PhysicsWorld, car: VehiclePhysics) => {
    for (let i = 0; i < n; i++) phys.step(1 / 60, (h) => car.step(h));
  };

  it('settles on all wheels and stays put when parked', () => {
    const { phys, car } = spawn(Math.PI);
    run(180, phys, car);
    expect(car.wheelsOnGround()).toBe(spec.wheels.length);
    expect(Math.abs(car.forwardSpeed())).toBeLessThan(0.4);
  });

  it('accelerates, stays upright and is capped near its top speed', () => {
    const { phys, car } = spawn(Math.PI);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    let peak = 0;
    for (let i = 0; i < 60 * 15; i++) {
      phys.step(1 / 60, (h) => car.step(h));
      peak = Math.max(peak, car.forwardSpeed());
    }
    expect(peak).toBeGreaterThan(spec.maxSpeed * 0.5);
    expect(peak).toBeLessThanOrEqual(spec.maxSpeed + 1.5);
    expect(car.up().y).toBeGreaterThan(0.97);
  });

  it('turns without tipping over', () => {
    const { phys, car } = spawn(Math.PI);
    car.input = { throttle: 1, steer: 1, handbrake: false };
    run(60 * 6, phys, car);
    expect(car.up().y).toBeGreaterThan(0.85);
    car.input = { throttle: 1, steer: -1, handbrake: false };
    run(60 * 6, phys, car);
    expect(car.up().y).toBeGreaterThan(0.85);
  });
});
