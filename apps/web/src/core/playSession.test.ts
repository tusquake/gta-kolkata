import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { PhysicsWorld, initPhysics } from '../physics/physicsWorld';
import { Boat } from '../vehicles/boat';
import { Vehicle } from '../vehicles/vehicle';
import {
  BOAT_SPECS,
  VEHICLE_SPECS,
  groundOffset,
  type VehicleSpec,
} from '../vehicles/vehicleSpecs';
import { INTERACT_RANGE, nearestEnterable } from './interaction';
import type { Input } from './input';
import { PlaySession } from './playSession';

beforeAll(async () => {
  await initPhysics();
});

/** Keyboard stand-in: `press` is true for exactly one update, `hold` stays down. */
class StubInput {
  private down = new Set<string>();
  private once = new Set<string>();
  press(code: string) {
    this.once.add(code);
  }
  hold(code: string, on: boolean) {
    if (on) this.down.add(code);
    else this.down.delete(code);
  }
  isDown(code: string) {
    return this.down.has(code);
  }
  pressed(code: string) {
    return this.once.has(code);
  }
  consumeLook(): [number, number] {
    return [0, 0];
  }
  endFrame() {
    this.once.clear();
  }
}

// Boats are driven differently (no wheels); wheeled vehicles are covered here.
const ROAD_SPECS: VehicleSpec[] = Object.values(VEHICLE_SPECS).filter(
  (s) => (s as { category?: string }).category !== 'boat',
);

const CENTRE = { x: 200, z: 200 };

function makeScene(spec: VehicleSpec, heading: number, at = CENTRE) {
  const physics = new PhysicsWorld();
  const vehicle = new Vehicle(
    physics.world,
    spec,
    { x: at.x, y: -groundOffset(spec) + 0.1, z: at.z },
    heading,
  );
  const input = new StubInput();
  const session = new PlaySession(
    physics,
    input as unknown as Input,
    new THREE.PerspectiveCamera(),
    [vehicle],
    { x: at.x + 20, y: 1.2, z: at.z + 20 },
  );
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      session.update(1 / 60);
      input.endFrame();
    }
  };
  step(90); // let everything settle on the ground
  return { physics, vehicle, input, session, step };
}

/** Is the player's capsule free of any solid collider (other than the player's own body)? */
function playerIsClear(s: ReturnType<typeof makeScene>): boolean {
  s.physics.step(1 / 60);
  const p = s.session.player.body.translation();
  const hit = s.physics.world.intersectionWithShape(
    p,
    { x: 0, y: 0, z: 0, w: 1 },
    new RAPIER.Capsule(0.45, 0.35),
    undefined,
    undefined,
    undefined,
    s.session.player.body,
  );
  return hit === null;
}

const localOf = (v: Vehicle, p: THREE.Vector3) =>
  p.clone().sub(v.position).applyQuaternion(v.root.quaternion.clone().invert());

describe.each(ROAD_SPECS)('$name: enter and exit', (spec) => {
  it('can be entered from every side within reach, and not from far away', () => {
    const s = makeScene(spec, 0.7);
    const hx = spec.half.x + 0.35;
    const hz = spec.bodyLength / 2;
    // Distance from the footprint (a box in the vehicle's own frame) to a local point.
    const boxDist = (lx: number, lz: number) =>
      Math.hypot(Math.max(Math.abs(lx) - hx, 0), Math.max(Math.abs(lz) - hz, 0));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      // Walk out along direction a (world) until the footprint is exactly 3 m away.
      const dirWorld = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const dirLocal = dirWorld.clone().applyQuaternion(s.vehicle.root.quaternion.clone().invert());
      let r = 0;
      while (boxDist(dirLocal.x * r, dirLocal.z * r) < 3) r += 0.05;
      s.session.player.teleport({
        x: s.vehicle.position.x + dirWorld.x * r,
        y: 1.2,
        z: s.vehicle.position.z + dirWorld.z * r,
      });
      s.step(5);
      expect(s.session.nearestVehicle(), `angle ${k}`).toBe(s.vehicle);
      expect(s.session.prompt).toContain('Enter');
      s.input.press('KeyF');
      s.step(2);
      expect(s.session.mode, `angle ${k}`).toBe('driving');
      expect(s.vehicle.occupied).toBe(true);
      s.input.press('KeyF');
      s.step(2);
      expect(s.session.mode).toBe('onFoot');
      expect(s.vehicle.occupied).toBe(false);
    }
    // Well outside the reach it must not be enterable.
    s.session.player.teleport({ x: s.vehicle.position.x + 40, y: 1.2, z: s.vehicle.position.z });
    s.step(5);
    expect(s.session.nearestVehicle()).toBeNull();
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('onFoot');
  });

  it('puts the player on a collision-free spot beside the door when parked', () => {
    const s = makeScene(spec, -1.2);
    s.session.player.teleport({
      x: s.vehicle.position.x + 2.5,
      y: 1.2,
      z: s.vehicle.position.z + 2.5,
    });
    s.step(5);
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('driving');
    s.step(20);
    s.input.press('KeyF');
    s.step(1);
    expect(s.session.mode).toBe('onFoot');
    expect(playerIsClear(s)).toBe(true);
    expect(s.session.player.body.translation().y).toBeGreaterThan(-0.5);
    // Default exit is the driver's side (local -x).
    expect(localOf(s.vehicle, s.session.player.position).x).toBeLessThan(0);
  });

  it('can be left while moving, leaving the player clear and the vehicle rolling to a stop', () => {
    const s = makeScene(spec, Math.PI);
    s.session.player.teleport({
      x: s.vehicle.position.x + 2.5,
      y: 1.2,
      z: s.vehicle.position.z,
    });
    s.step(5);
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('driving');
    s.input.hold('KeyW', true);
    s.step(150); // build up speed
    expect(s.vehicle.speedKmh).toBeGreaterThan(3);
    s.input.hold('KeyW', false);
    s.input.press('KeyF');
    s.step(1);
    expect(s.session.mode).toBe('onFoot');
    expect(s.vehicle.occupied).toBe(false);
    expect(playerIsClear(s)).toBe(true);
    s.step(600);
    expect(s.vehicle.speedKmh).toBeLessThan(2); // parked again (handbrake)
  });

  it('exits on the other side when the driver side is blocked by a wall', () => {
    const s = makeScene(spec, 0);
    // A wall just beyond the driver's side (local -x, which is world -x for heading 0).
    s.physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.3, 3, 6).setTranslation(
        s.vehicle.position.x - (spec.half.x + 1.2),
        2,
        s.vehicle.position.z,
      ),
    );
    s.physics.step(1 / 60);
    s.session.player.teleport({
      x: s.vehicle.position.x + spec.half.x + 2,
      y: 1.2,
      z: s.vehicle.position.z,
    });
    s.step(5);
    s.input.press('KeyF');
    s.step(2);
    s.input.press('KeyF');
    s.step(1);
    expect(s.session.mode).toBe('onFoot');
    expect(localOf(s.vehicle, s.session.player.position).x).toBeGreaterThan(0);
    expect(playerIsClear(s)).toBe(true);
  });

  it('never drops the player into the river when parked by the quay', () => {
    // Quay wall is at x = 40..41.2; park just inland facing +z so the driver's side points at the river.
    const s = makeScene(spec, 0, { x: 41.2 + spec.half.x + 0.9, z: 120 });
    s.session.player.teleport({
      x: s.vehicle.position.x + spec.half.x + 2,
      y: 1.2,
      z: s.vehicle.position.z,
    });
    s.step(5);
    s.input.press('KeyF');
    s.step(2);
    s.input.press('KeyF');
    s.step(1);
    s.step(90);
    const p = s.session.player.position;
    expect(p.x).toBeGreaterThan(41);
    expect(p.y).toBeGreaterThan(-0.5);
  });
});

describe.each(Object.values(BOAT_SPECS))('$name (boat): enter and exit', (spec) => {
  const make = (x: number) => {
    const physics = new PhysicsWorld();
    const boat = new Boat(physics.world, spec, { x, z: 120 }, 0);
    const input = new StubInput();
    const session = new PlaySession(
      physics,
      input as unknown as Input,
      new THREE.PerspectiveCamera(),
      [boat],
      { x: 38, y: 1.2, z: 120 },
    );
    // A small jetty reaching into the river, like the real one at Princep Ghat.
    physics.world.createCollider(
      RAPIER.ColliderDesc.cuboid(2.8, 0.15, 4).setTranslation(38.4, 0.15, 120),
    );
    const notices: string[] = [];
    session.notice = (t) => notices.push(t);
    const step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        session.update(1 / 60);
        input.endFrame();
      }
    };
    step(60);
    return { boat, input, session, step, notices };
  };

  it('can be boarded from the bank and left again onto dry land', () => {
    const s = make(32);
    expect(s.session.nearestVehicle()).toBe(s.boat);
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('driving');
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('onFoot');
    expect(s.session.player.position.x).toBeGreaterThan(41.5);
    expect(s.boat.occupied).toBe(false);
  });

  it('keeps you aboard in mid-river and tells you to dock first', () => {
    const s = make(0);
    s.session.enter(s.boat);
    s.step(2);
    s.input.press('KeyF');
    s.step(2);
    expect(s.session.mode).toBe('driving');
    expect(s.notices.length).toBeGreaterThan(0);
  });
});

describe('interaction helpers', () => {
  it('nearestEnterable picks the closest footprint within range', () => {
    const mk = (d: number) => ({ distanceTo: () => d });
    const a = mk(4);
    const b = mk(2);
    expect(nearestEnterable([a, b], new THREE.Vector3())).toBe(b);
    expect(nearestEnterable([mk(INTERACT_RANGE + 0.1)], new THREE.Vector3())).toBeNull();
  });
});
