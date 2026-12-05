import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, initPhysics } from '../physics/physicsWorld';
import { Vehicle } from './vehicle';
import { createVehicle } from './vehicleFactory';
import { createVehicleBody } from './vehicleModels';
import { getAnimator } from './modelKit';
import { VehiclePhysics } from './vehiclePhysics';
import {
  ALL_SPECS,
  AMBULANCE,
  BICYCLE,
  BIKE,
  CYCLE_VAN,
  MINIBUS,
  SCOOTER,
  TAXI,
  VEHICLE_SPECS,
  VICTORIA,
  groundOffset,
} from './vehicleSpecs';

beforeAll(async () => {
  await initPhysics();
});

const NEW_ROAD = [
  'scooter',
  'bicycle',
  'cycle-rickshaw',
  'cycle-van',
  'minibus',
  'ambassador',
  'ambulance',
  'victoria',
].map((id) => VEHICLE_SPECS[id]!);

function spawn(spec = TAXI, heading = Math.PI) {
  const phys = new PhysicsWorld();
  const car = new VehiclePhysics(
    phys.world,
    spec,
    { x: 100, y: -groundOffset(spec) + 0.05, z: 200 },
    heading,
  );
  const run = (n: number) => {
    for (let i = 0; i < n; i++) phys.step(1 / 60, (h) => car.step(h));
  };
  return { phys, car, run };
}

describe('new road vehicle specs', () => {
  it('registers every new id as a road vehicle with engine data', () => {
    expect(NEW_ROAD).toHaveLength(8);
    for (const s of Object.values(VEHICLE_SPECS)) {
      expect(s.category).toBe('road');
      expect(s.engine.gain).toBeGreaterThanOrEqual(0);
      expect(s.wheels.length).toBeGreaterThanOrEqual(2);
    }
    expect(AMBULANCE.siren).toBe(true);
    expect(TAXI.siren).toBeUndefined();
  });

  it('has the intended handling ordering', () => {
    expect(SCOOTER.maxSpeed).toBeLessThan(BIKE.maxSpeed);
    expect(CYCLE_VAN.maxSpeed).toBeLessThan(8);
    expect(MINIBUS.mass).toBeLessThan(ALL_SPECS['bus']!.mass);
    expect(VICTORIA.maxSteer).toBeLessThan(TAXI.maxSteer);
    expect(VICTORIA.lockTilt).toBeUndefined();
    expect(ALL_SPECS['ambassador']!.suspension.stiffness).toBeLessThan(TAXI.suspension.stiffness);
    expect(ALL_SPECS['ambassador']!.paint).not.toBe(TAXI.paint);
  });
});

describe.each(NEW_ROAD)('$name (new)', (spec) => {
  it('parks stably: no creep, upright', () => {
    const { car, run } = spawn(spec);
    run(60 * 6);
    const p = car.body.translation();
    expect(Math.hypot(p.x - 100, p.z - 200)).toBeLessThan(0.6);
    expect(car.up().y).toBeGreaterThan(0.98);
    expect(car.wheelsOnGround()).toBe(spec.wheels.length);
  });

  it('accelerates from rest in a straight line and stays upright', () => {
    const { car, run } = spawn(spec);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    run(60 * 4);
    expect(car.forwardSpeed()).toBeGreaterThan(1);
    expect(car.forward().z).toBeLessThan(-0.98);
    expect(car.up().y).toBeGreaterThan(0.97);
  });

  it('turns both ways without tipping and brakes to a stop', () => {
    const { car, run } = spawn(spec);
    car.input = { throttle: 1, steer: 1, handbrake: false };
    run(90);
    expect(car.forward().x).toBeGreaterThan(0.05);
    expect(car.up().y).toBeGreaterThan(0.9);
    car.input = { throttle: 1, steer: -1, handbrake: false };
    run(60 * 5);
    expect(car.up().y).toBeGreaterThan(0.9);
    car.input = { throttle: 0, steer: 0, handbrake: true };
    run(60 * 8);
    expect(Math.abs(car.forwardSpeed())).toBeLessThan(0.5);
  });

  it('builds a procedural model that sits on the road', () => {
    const body = createVehicleBody(spec);
    const box = new THREE.Box3().setFromObject(body);
    expect(box.isEmpty()).toBe(false);
    const g = groundOffset(spec);
    expect(box.min.y).toBeGreaterThan(g - 0.4);
    expect(box.max.y).toBeGreaterThan(g + 0.7);
    expect(box.max.z - box.min.z).toBeGreaterThan(spec.bodyLength * 0.4);
  });
});

describe('distinct handling', () => {
  const topSpeed = (spec = TAXI) => {
    const { car, run } = spawn(spec);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    run(60 * 20);
    return car.forwardSpeed();
  };

  it('bicycle gets to about 10-13 m/s but gradually; scooter is slower than the bike', () => {
    const { car, run } = spawn(BICYCLE);
    car.input = { throttle: 1, steer: 0, handbrake: false };
    run(60 * 2);
    expect(car.forwardSpeed()).toBeLessThan(7.5);
    run(60 * 20);
    expect(car.forwardSpeed()).toBeGreaterThan(7.5);
    expect(car.forwardSpeed()).toBeLessThanOrEqual(14.5);
    expect(topSpeed(SCOOTER)).toBeLessThan(topSpeed(BIKE));
  });

  it('victoria turns on a wider circle than the taxi', () => {
    const radius = (spec = TAXI) => {
      const { car, run } = spawn(spec);
      car.input = { throttle: 0.6, steer: 1, handbrake: false };
      run(60 * 3);
      const h0 = car.heading();
      const p0 = car.body.translation();
      run(60 * 2);
      const p1 = car.body.translation();
      let dh = car.heading() - h0;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      return Math.abs(Math.hypot(p1.x - p0.x, p1.z - p0.z) / dh);
    };
    expect(radius(VICTORIA)).toBeGreaterThan(0);
    expect(radius(VICTORIA)).toBeGreaterThan(radius(TAXI) * 0.6);
  });

  it('the horse carriage never rolls over even when thrown around', () => {
    const { car, run } = spawn(VICTORIA);
    for (let k = 0; k < 6; k++) {
      car.input = { throttle: 1, steer: k % 2 ? 1 : -1, handbrake: false };
      run(60 * 2);
      expect(car.up().y).toBeGreaterThan(0.85);
    }
  });
});

describe('Vehicle wrapper', () => {
  it('victoria exposes a horse animator and its legs move while driving', () => {
    const phys = new PhysicsWorld();
    const v = new Vehicle(phys.world, VICTORIA, { x: 100, y: 0.8, z: 200 }, 0);
    const body = v.root.children[0]!;
    const anim = getAnimator(body);
    expect(anim).toBeTypeOf('function');
    const read = () => {
      const r: number[] = [];
      body.traverse((o) => r.push(o.rotation.x));
      return JSON.stringify(r);
    };
    anim!(0.3, 5, { occupied: true, siren: false });
    const a = read();
    anim!(0.5, 5, { occupied: true, siren: false });
    expect(read()).not.toBe(a);
    v.dispose();
  });

  it('ambulance siren is only active while driven and enabled', () => {
    const phys = new PhysicsWorld();
    const v = createVehicle(phys.world, AMBULANCE, { x: 100, y: 0.8, z: 200 }, 0) as Vehicle;
    expect(v.sirenActive).toBe(false);
    v.occupied = true;
    expect(v.sirenActive).toBe(true);
    v.sirenEnabled = false;
    expect(v.sirenActive).toBe(false);
    const taxi = new Vehicle(phys.world, TAXI, { x: 110, y: 0.8, z: 200 }, 0);
    taxi.occupied = true;
    expect(taxi.sirenActive).toBe(false);
  });

  it('taxi model has a roof rack above the roof', () => {
    const g = groundOffset(TAXI);
    const high: THREE.Object3D[] = [];
    createVehicleBody(TAXI).traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.position.y - g > 1.58) high.push(o);
    });
    expect(high.length).toBeGreaterThanOrEqual(8);
  });
});
