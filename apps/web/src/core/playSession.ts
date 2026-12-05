import * as THREE from 'three';
import { Player, FOOT_OFFSET } from '../characters/player';
import type { PhysicsWorld } from '../physics/physicsWorld';
import type { Tram } from '../npc/tram';
import type { VehicleLike as Vehicle } from '../vehicles/vehicleLike';
import type { Input } from './input';
import { INTERACT_RANGE, chooseExitSpot, nearestEnterable } from './interaction';
import { ThirdPersonCamera } from './thirdPersonCamera';

export type Mode = 'onFoot' | 'driving' | 'riding';

/** You can climb into a vehicle that is rolling slower than this (m/s); faster ones must be slowed. */
const ENTER_MAX_SPEED = 9;

/** Camera-relative movement vector from WASD/arrow keys (length <= 1). */
export function moveVector(
  keys: { fwd: boolean; back: boolean; left: boolean; right: boolean },
  forward: THREE.Vector3,
  right: THREE.Vector3,
): THREE.Vector3 {
  const v = new THREE.Vector3();
  if (keys.fwd) v.add(forward);
  if (keys.back) v.sub(forward);
  if (keys.right) v.add(right);
  if (keys.left) v.sub(right);
  return v.lengthSq() > 1 ? v.normalize() : v;
}

/** Ties together player, vehicles, camera and physics, and handles entering/exiting cars. */
export class PlaySession {
  mode: Mode = 'onFoot';
  readonly player: Player;
  readonly camera: ThirdPersonCamera;
  current: Vehicle | null = null;
  /** Extra physics vehicles (police) that are stepped and drawn but can't be entered. */
  extra: Vehicle[] = [];
  /** When false (free-fly debug camera) the player and car ignore the keyboard. */
  controlsEnabled = true;
  /** When false the camera is driven by someone else (free-fly debug camera). */
  cameraEnabled = true;
  /** Optional: borrow an NPC-driven vehicle nearby; returns the new player vehicle or null. */
  hijack: ((player: THREE.Vector3) => Vehicle | null) | null = null;
  /** Photo mode: keep mouse-look working while movement is disabled. */
  allowLook = false;
  /** Run by default (Shift then walks instead). */
  alwaysRun = false;
  /** Optional: whether the player may sprint right now (stamina). */
  canRun: (() => boolean) | null = null;
  /** Driving-skill steering assist (0..0.2), set by the progression system. */
  drivingAssist = 0;
  /** Optional: true while a vehicle's engine must not respond to the throttle (no fuel, refuelling). */
  engineCut: ((v: Vehicle) => boolean) | null = null;
  /** Optional: show a short message to the player (e.g. 'bring the boat closer to the bank'). */
  notice: ((text: string) => void) | null = null;
  /** Optional: prompt text when an NPC vehicle is in reach. */
  hijackHint: ((player: THREE.Vector3) => string) | null = null;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly input: Input,
    cam: THREE.PerspectiveCamera,
    readonly vehicles: Vehicle[],
    playerStart: { x: number; y: number; z: number },
    private readonly tram: Tram | null = null,
  ) {
    this.player = new Player(physics.world, playerStart);
    this.camera = new ThirdPersonCamera(cam);
  }

  /** The point the world should centre on (streaming, shadows). */
  get focus(): THREE.Vector3 {
    if (this.mode === 'riding' && this.tram) return this.tram.position;
    return this.mode === 'driving' && this.current ? this.current.position : this.player.position;
  }

  /** Moving vehicle that can bump pedestrians (the player's, when driving). */
  get bumper(): { x: number; z: number; speed: number } | null {
    if (this.mode !== 'driving' || !this.current) return null;
    const p = this.current.position;
    return { x: p.x, z: p.z, speed: Math.abs(this.current.physics.forwardSpeed()) };
  }

  /** The vehicle you could get into right now (within INTERACT_RANGE of its footprint), if any. */
  nearestVehicle(): Vehicle | null {
    return nearestEnterable(this.vehicles, this.player.position, INTERACT_RANGE);
  }

  /** Text for the on-screen prompt (empty = nothing to show). */
  get prompt(): string {
    if (this.mode === 'riding' && this.tram) {
      return this.tram.speed > 2
        ? 'Riding the tram - next stop: ' + this.tram.nextStopName
        : 'F  get off the tram';
    }
    if (this.mode === 'driving') return 'F · নামো (Namo) / Exit    Space · handbrake';
    const p = this.player.position;
    const v = this.nearestVehicle();
    const tramNear = this.tram && this.tram.distanceTo(p.x, p.z) < 5 && this.tram.speed < 4;
    if (tramNear && (!v || this.tram!.distanceTo(p.x, p.z) < v.distanceTo(p)))
      return 'F  ride the tram';
    if (v) {
      return v.speedKmh / 3.6 > ENTER_MAX_SPEED
        ? `${v.spec.name}: slow down to get in`
        : `F · গাড়িতে ওঠো (Gari-te utho) / Enter the ${v.spec.name.toLowerCase()}`;
    }
    return this.hijackHint?.(p) ?? '';
  }

  update(dt: number): void {
    const i = this.input;
    const [dx, dy] = i.consumeLook();
    if (this.controlsEnabled || this.allowLook) this.camera.look(dx, dy);

    const k = this.controlsEnabled;
    const down = (a: string, b: string) => k && (i.isDown(a) || i.isDown(b));

    if (this.mode === 'onFoot') {
      const dir = moveVector(
        {
          fwd: down('KeyW', 'ArrowUp'),
          back: down('KeyS', 'ArrowDown'),
          left: down('KeyA', 'ArrowLeft'),
          right: down('KeyD', 'ArrowRight'),
        },
        this.camera.forward(),
        this.camera.right(),
      );
      this.player.update(dt, {
        x: dir.x,
        z: dir.z,
        run: k && i.isDown('ShiftLeft') !== this.alwaysRun && (this.canRun?.() ?? true),
        jump: k && i.pressed('Space'),
      });
      if (k && i.pressed('KeyF')) this.tryEnter();
    } else if (this.mode === 'riding') {
      if (k && i.pressed('KeyF') && this.tram && this.tram.speed < 2) this.getOffTram();
    } else if (this.current) {
      const throttle = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0);
      const steer = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
      this.current.physics.input = {
        throttle: this.engineCut?.(this.current) ? 0 : throttle,
        steer,
        handbrake: k && i.isDown('Space'),
        assist: this.drivingAssist,
      };
      if (k && i.pressed('KeyF')) this.tryExit();
    }

    this.physics.step(dt, (h) => {
      this.vehicles.forEach((v) => v.prePhysics(h));
      this.extra.forEach((v) => v.prePhysics(h));
    });

    this.vehicles.forEach((v) => v.sync());
    this.extra.forEach((v) => v.sync());
    if (this.mode === 'onFoot') this.player.sync(dt);

    if (!this.cameraEnabled) return;
    const target = this.focus.clone();
    target.y += this.mode === 'onFoot' ? 1.0 : this.mode === 'riding' ? 2.4 : 1.3;
    const followBody =
      this.mode === 'driving' && this.current ? this.current.physics.body : this.player.body;
    this.camera.update(
      dt,
      target,
      this.mode === 'driving' && this.current
        ? {
            heading: this.current.physics.heading(),
            speed: Math.abs(this.current.physics.forwardSpeed()),
            body: this.current.position,
            eye: {
              fwd: this.current.spec.bodyLength * 0.08,
              up: Math.min(1.8, Math.max(0.7, this.current.spec.half.y + 0.6)),
            },
          }
        : null,
      this.physics,
      followBody,
    );
  }

  private tryEnter(): void {
    let v = this.nearestVehicle();
    const p = this.player.position;
    if (this.tram && this.tram.speed < 4 && this.tram.distanceTo(p.x, p.z) < 5) {
      if (!v || this.tram.distanceTo(p.x, p.z) < v.distanceTo(p)) {
        this.mode = 'riding';
        this.tram.occupied = true;
        this.player.setActive(false);
        return;
      }
    }
    if (!v) v = this.hijack?.(p) ?? null;
    else if (v.speedKmh / 3.6 > ENTER_MAX_SPEED) return; // too fast to hop on
    if (v) this.enter(v);
  }

  /** Gets the player into a vehicle. */
  enter(v: Vehicle): void {
    this.current = v;
    v.occupied = true;
    this.mode = 'driving';
    this.player.setActive(false);
  }

  /** Puts the player on foot at a position (used when loading a save). */
  forceOnFoot(pos: { x: number; y: number; z: number }): void {
    if (this.current) this.current.occupied = false;
    this.current = null;
    if (this.tram) this.tram.occupied = false;
    this.mode = 'onFoot';
    this.player.setActive(true);
    this.player.teleport(pos);
  }

  private getOffTram(): void {
    if (!this.tram) return;
    this.player.teleport({ x: this.tram.x, y: 1.2, z: this.tram.position.z + 6.4 });
    this.player.setActive(true);
    this.tram.occupied = false;
    this.mode = 'onFoot';
  }

  /** Leaves the vehicle at any speed, stepping out beside the door onto a collision-free spot. */
  tryExit(): void {
    const v = this.current;
    if (!v) return;
    if (v.spec.category === 'boat') return this.leaveBoat(v);
    const spot = chooseExitSpot(this.physics, v);
    this.player.teleport({ x: spot.x, y: Math.max(spot.y, 0) + FOOT_OFFSET + 0.2, z: spot.z });
    this.player.heading = v.physics.heading();
    this.player.setActive(true);
    v.occupied = false;
    this.current = null;
    this.mode = 'onFoot';
  }

  /** Boats: you can only step off near a bank or jetty (otherwise you would drop into the river). */
  private leaveBoat(v: Vehicle): void {
    const pos = v.position;
    const side = pos.x >= 0 ? 1 : -1;
    const toBank = 40 - Math.abs(pos.x);
    if (toBank > 12) {
      this.notice?.('Bring the boat closer to the bank to get off / পাড়ের কাছে নৌকো আনো');
      return;
    }
    this.player.teleport({ x: side * 44, y: 1.4, z: pos.z });
    this.player.heading = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.player.setActive(true);
    v.occupied = false;
    this.current = null;
    this.mode = 'onFoot';
  }
}
