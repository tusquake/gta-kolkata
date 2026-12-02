import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PhysicsWorld, initPhysics } from '../physics/physicsWorld';
import { RIVER_HALF_WIDTH, WATER_LEVEL } from '../world/constants';
import { Boat } from './boat';
import { createVehicle } from './vehicleFactory';
import { BOAT_SPECS, FERRY, NOUKA } from './vehicleSpecs';

beforeAll(async () => {
  await initPhysics();
});

const make = (spec = NOUKA, x = 0, z = 100, heading = Math.PI) => {
  const phys = new PhysicsWorld();
  const boat = new Boat(phys.world, spec, { x, y: 0, z }, heading);
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      phys.step(1 / 60, (h) => boat.prePhysics(h));
      boat.sync();
    }
  };
  return { phys, boat, run };
};

describe.each(Object.values(BOAT_SPECS))('$name', (spec) => {
  it('floats on the water plane and stays put when empty', () => {
    const { boat, run } = make(spec);
    run(5);
    const t = boat.physics.body.translation();
    expect(t.y).toBeCloseTo(WATER_LEVEL, 3);
    expect(boat.root.position.y).toBeGreaterThan(WATER_LEVEL - 0.2);
    expect(boat.root.position.y).toBeLessThan(WATER_LEVEL + 0.2);
    expect(Math.hypot(t.x, t.z - 100)).toBeLessThan(0.1);
    expect(boat.physics.up().y).toBeGreaterThan(0.98);
  });

  it('bobs gently (cosmetic) and rolls only a little', () => {
    const { boat, run } = make(spec);
    const ys: number[] = [];
    for (let i = 0; i < 20; i++) {
      run(0.25);
      ys.push(boat.root.position.y);
    }
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.005);
    expect(Math.abs(boat.root.rotation.z)).toBeLessThan(0.2);
  });

  it('thrusts forward up to (not past) its top speed', () => {
    const { boat, run } = make(spec);
    boat.occupied = true;
    boat.physics.input = { throttle: 1, steer: 0, handbrake: false };
    run(60);
    const v = boat.physics.forwardSpeed();
    expect(v).toBeGreaterThan(spec.boat!.maxSpeed * 0.5);
    expect(v).toBeLessThanOrEqual(spec.boat!.maxSpeed + 0.01);
    expect(boat.physics.body.translation().z).toBeLessThan(100); // heading PI = north (-z)
    expect(boat.speedKmh).toBeCloseTo(v * 3.6, 3);
  });

  it('turns right for steer +1 and left for -1', () => {
    // Facing north (heading PI): a right turn swings the bow towards +x.
    const bowX = (steer: number) => {
      const r = make(spec);
      r.boat.occupied = true;
      r.boat.physics.input = { throttle: 1, steer, handbrake: false };
      r.run(1.5);
      return Math.sin(r.boat.physics.heading());
    };
    expect(bowX(1)).toBeGreaterThan(0.02);
    expect(bowX(-1)).toBeLessThan(-0.02);
  });

  it('stops when the throttle is released and the anchor is down', () => {
    const { boat, run } = make(spec);
    boat.occupied = true;
    boat.physics.input = { throttle: 1, steer: 0, handbrake: false };
    run(10);
    boat.physics.input = { throttle: 0, steer: 0, handbrake: true };
    run(15);
    expect(Math.abs(boat.physics.forwardSpeed())).toBeLessThan(0.15);
  });

  it('reverses gently', () => {
    const { boat, run } = make(spec);
    boat.occupied = true;
    boat.physics.input = { throttle: -1, steer: 0, handbrake: false };
    run(8);
    expect(boat.physics.forwardSpeed()).toBeLessThan(-0.5);
    expect(boat.physics.forwardSpeed()).toBeGreaterThanOrEqual(-spec.boat!.reverseMaxSpeed - 0.01);
  });

  it('never leaves the river, whichever way it is driven', () => {
    for (const heading of [Math.PI / 2, -Math.PI / 2, Math.PI / 4]) {
      const { boat, run } = make(spec, 0, 0, heading);
      boat.occupied = true;
      boat.physics.input = { throttle: 1, steer: 0.1, handbrake: false };
      let worst = 0;
      for (let k = 0; k < 40; k++) {
        run(1);
        worst = Math.max(worst, Math.abs(boat.physics.x));
      }
      expect(worst).toBeLessThan(RIVER_HALF_WIDTH - 1);
      expect(boat.physics.body.translation().y).toBeCloseTo(WATER_LEVEL, 3);
    }
  });

  it('pushes back softly: speed towards the bank falls before the wall', () => {
    const { boat, run } = make(spec, 0, 0, -Math.PI / 2); // heading west, forward = -x
    boat.occupied = true;
    boat.physics.input = { throttle: 1, steer: 0, handbrake: false };
    let slowest = Infinity;
    for (let k = 0; k < 60; k++) {
      run(0.5);
      if (boat.physics.x < -20) slowest = Math.min(slowest, Math.abs(boat.physics.vx));
    }
    expect(slowest).toBeLessThan(spec.boat!.maxSpeed * 0.6);
  });
});

describe('boat vs ferry character', () => {
  it('the ferry turns slower and heavier than the nouka', () => {
    const turn = (spec = NOUKA) => {
      const { boat, run } = make(spec);
      boat.occupied = true;
      boat.physics.input = { throttle: 1, steer: 1, handbrake: false };
      run(5);
      return Math.abs(boat.physics.yawRate);
    };
    expect(turn(FERRY)).toBeLessThan(turn(NOUKA));
  });

  it('createVehicle picks Boat for boats', () => {
    const phys = new PhysicsWorld();
    const v = createVehicle(phys.world, NOUKA, { x: 0, y: 0, z: 0 }, 0);
    expect(v).toBeInstanceOf(Boat);
    expect(v.distanceTo(new THREE.Vector3(0, 0, 0))).toBe(0);
    expect(v.distanceTo(new THREE.Vector3(10, 0, 0))).toBeGreaterThan(8);
    v.dispose();
  });
});
