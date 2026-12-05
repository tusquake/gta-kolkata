/**
 * FeelHub: the "feel and sound" layer (FL01-FL06), like CombatHub owns combat. game.ts builds it,
 * calls `tick(rawDt)` for the hit-stop time scale, `update(dt, time)` once a frame before render,
 * `strike(damage)` from the combat hook, `applySettings(s)`, and forwards `audio.onSound`.
 *
 *   FL01 footsteps by surface     surface.ts, footsteps.ts
 *   FL02 tyre skid                skid.ts, skidMarks.ts, feelSynth.ts
 *   FL03 vehicle damage tiers     damageTiers.ts, damageVisuals.ts
 *   FL04 camera shake, hit-stop   shake.ts
 *   FL05 interior muffling        audio/interior.ts (applied in AudioEngine.update)
 *   FL06 sound captions           captions.ts, captionUi.ts
 */
import * as THREE from 'three';
import type { Damage } from '../activities/fuel';
import type { AudioEngine } from '../audio/audioEngine';
import { FOOT_OFFSET } from '../characters/player';
import type { PlaySession } from '../core/playSession';
import type { Settings } from '../game/settings';
import { Vehicle } from '../vehicles/vehicle';
import type { VehicleLike } from '../vehicles/vehicleLike';
import { groundHeightAt } from '../world/terrain';
import { CaptionQueue, type CaptionId } from './captions';
import { CaptionUi } from './captionUi';
import { DamageVisuals } from './damageVisuals';
import { powerMultiplier, smokeFor, tierOf, type DamageTier } from './damageTiers';
import { playImpact, SquealVoice } from './feelSynth';
import {
  STEP_MAX_DURATION,
  StrideClock,
  VoiceLimiter,
  footstepGain,
  playFootstep,
} from './footsteps';
import {
  HitStop,
  ShakeEnvelope,
  hitStopMs,
  shakeFromImpact,
  shakeFromPunch,
  type ShakeSample,
} from './shake';
import { SKID_THRESHOLD, WheelTrail, slipAmount, squealParams } from './skid';
import { SkidRenderer } from './skidMarks';
import { surfaceAt } from './surface';

export interface FeelDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  audio: AudioEngine;
  session: PlaySession;
  settings(): Settings;
  vehicles(): readonly VehicleLike[];
  /** The damage counter of a vehicle (activities hub), or null if it has none yet. */
  damageOf(v: VehicleLike): Damage | null;
  /** Street wetness 0..1. */
  wet(): number;
  /** Place of worship: everything stays quiet. */
  sacred(): boolean;
  calm(): boolean;
  /** True while something else owns the player or camera (metro ride, free-fly, photo mode). */
  suspended(): boolean;
  /** Positions of hostile fighters, for the "footsteps behind you" caption. */
  hostiles(): ReadonlyArray<{ x: number; z: number }>;
}

const CAPTION_FOR: Readonly<Record<string, CaptionId>> = {
  horn: 'horn',
  thunder: 'thunder',
  siren: 'siren',
  'tram-bell': 'tram-bell',
  'temple-bell': 'temple-bell',
  conch: 'conch',
  ulu: 'ulu',
};

const DAMAGE_SCAN = 0.4;

export class FeelHub {
  readonly captions = new CaptionQueue();
  readonly shake = new ShakeEnvelope();
  readonly hitStop = new HitStop();
  readonly skids = new SkidRenderer();
  private readonly captionUi = new CaptionUi(this.captions);
  private readonly visuals = new DamageVisuals();
  private readonly stride = new StrideClock();
  private readonly limiter = new VoiceLimiter(4);
  private readonly impactLimiter = new VoiceLimiter(2);
  private readonly trail = new WheelTrail();
  private readonly sample: ShakeSample = { x: 0, y: 0, roll: 0 };
  private squeal: SquealVoice | null = null;
  private lastSquealGain = 0;
  private lastSlip = 0;
  private smokeAcc = 0;
  private engineSmokeAcc = 0;
  private prevSpeed = 0;
  private prevCar: VehicleLike | null = null;
  private crashCooldown = 0;
  private stepsBehindCooldown = 0;
  private scan = 0;
  private time = 0;
  private smoking: { v: Vehicle; tier: DamageTier }[] = [];

  constructor(private readonly d: FeelDeps) {
    d.scene.add(this.skids.group);
    d.audio.onSound = (name, dist) => this.heard(name, dist);
    this.applySettings(d.settings());
  }

  /** Settings: the captions switch and reduced motion (which disables shake and hit-stop). */
  applySettings(s: Settings): void {
    this.captions.setEnabled(s.soundCaptions);
    this.shake.enabled = !s.reducedMotion;
    this.hitStop.enabled = !s.reducedMotion;
  }

  /** Game-time multiplier for this frame (hit-stop dips it for 40-80 ms). */
  tick(rawDt: number): number {
    return this.hitStop.scale(rawDt);
  }

  /** The player's blow connected (melee AttackSpec.damage). */
  strike(damage: number): void {
    this.shake.add(shakeFromPunch(damage));
    this.hitStop.trigger(hitStopMs(damage));
  }

  /** Forwarded from AudioEngine.onSound. */
  private heard(name: string, distance: number): void {
    const id = CAPTION_FOR[name];
    if (id) this.captions.offer(id, distance, this.time);
  }

  update(dt: number, time: number): void {
    this.time = time;
    const { session } = this.d;
    const car = session.mode === 'driving' ? session.current : null;
    const wet = this.d.wet();
    const suspended = this.d.suspended();

    if (!suspended) {
      if (session.mode === 'onFoot') this.footsteps(dt, wet);
      this.driving(dt, car, time, wet);
    }
    this.scanDamage(dt);
    this.smoke(dt);
    this.skids.update(dt, time, wet);
    this.captionUi.update(time);

    // Camera shake last, after the camera has been placed for this frame.
    this.shake.update(dt);
    if (this.shake.trauma > 0.001 && !suspended) {
      const o = this.shake.sample(time, this.sample);
      const cam = this.d.camera;
      cam.translateX(o.x);
      cam.translateY(o.y);
      cam.rotateZ(o.roll);
    }
  }

  // ---- FL01 -----------------------------------------------------------------------------------

  private footsteps(dt: number, wet: number): void {
    const { session, audio } = this.d;
    const p = session.player;
    const speed = p.horizontalSpeed;
    this.stepsBehindCooldown -= dt;
    const foot = this.stride.advance(dt, speed, p.grounded);
    if (foot < 0) return;
    const pos = p.position;
    const surface = surfaceAt(pos.x, pos.z, pos.y - FOOT_OFFSET, wet);
    if (surface === 'puddle') this.captions.offer('splash', 0, this.time);
    const env = audio.feelEnv();
    if (!env || !this.limiter.tryAcquire(env.ctx.currentTime, STEP_MAX_DURATION)) return;
    const gain = footstepGain({
      surface,
      speed,
      calm: env.calm || this.d.calm(),
      sacred: env.sacred,
    });
    playFootstep(env.ctx, env.out, env.noise, surface, gain, foot === 0 ? -0.2 : 0.2);
    this.behindCaption(pos, p.heading);
  }

  /** "Footsteps behind you": a hostile fighter close and behind the player. */
  private behindCaption(pos: THREE.Vector3, heading: number): void {
    if (this.stepsBehindCooldown > 0) return;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    for (const h of this.d.hostiles()) {
      const dx = h.x - pos.x;
      const dz = h.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 8 || dist < 0.5) continue;
      if ((dx * fx + dz * fz) / dist < -0.35) {
        this.stepsBehindCooldown = 4;
        this.captions.offer('steps-behind', dist, this.time);
        return;
      }
    }
  }

  // ---- FL02 / FL04 (collisions) ---------------------------------------------------------------

  private driving(dt: number, car: VehicleLike | null, time: number, wet: number): void {
    this.crashCooldown -= dt;
    const veh = car instanceof Vehicle ? car : null;
    if (car !== this.prevCar) {
      this.prevCar = car;
      this.prevSpeed = 0;
      this.trail.reset();
    }
    if (!car) {
      this.setSqueal(0, 0);
      this.lastSlip = 0;
      return;
    }
    const speed = Math.abs(car.physics.forwardSpeed());
    const loss = this.prevSpeed - speed;
    this.prevSpeed = speed;
    if (loss > 6 && this.crashCooldown <= 0) {
      this.crashCooldown = 0.7;
      this.shake.add(shakeFromImpact(loss));
      this.captions.offer('crash', 0, time);
      const env = this.d.audio.feelEnv();
      if (env && this.impactLimiter.tryAcquire(env.ctx.currentTime, 0.4))
        playImpact(
          env.ctx,
          env.out,
          env.noise,
          Math.min(1, loss / 20),
          (env.calm ? 0.6 : 1) * (env.sacred ? 0.5 : 1),
        );
    }
    if (!veh) return;

    const phys = veh.physics;
    const f = phys.forward();
    const v = phys.body.linvel();
    const forward = v.x * f.x + v.z * f.z;
    const lateral = v.x * f.z - v.z * f.x;
    const grounded = phys.wheelsOnGround() >= Math.min(2, veh.spec.wheels.length);
    const slip = slipAmount({
      lateral,
      forward,
      throttle: phys.input.throttle,
      handbrake: phys.input.handbrake,
      grounded,
    });
    if (slip >= 0.5 && this.lastSlip < 0.5) this.captions.offer('screech', 0, time);
    this.lastSlip = slip;
    this.setSqueal(slip, Math.hypot(forward, lateral));

    // Marks and smoke from the wheels.
    const t = phys.body.translation();
    const h = phys.heading();
    const ch = Math.cos(h);
    const sh = Math.sin(h);
    const width = Math.max(0.12, (veh.spec.wheelWidth ?? 0.22) * 0.85);
    veh.spec.wheels.forEach((w, i) => {
      const wx = t.x + w.x * ch + w.z * sh;
      const wz = t.z - w.x * sh + w.z * ch;
      this.trail.track(
        this.skids.buffer,
        i,
        wx,
        groundHeightAt(wx, wz) + 0.1,
        wz,
        slip,
        width,
        time,
      );
    });
    if (slip >= SKID_THRESHOLD) {
      this.smokeAcc += dt * 26 * slip;
      while (this.smokeAcc >= 1) {
        this.smokeAcc -= 1;
        const w = veh.spec.wheels[this.smokeAcc > 0.5 ? 0 : veh.spec.wheels.length - 1]!;
        const wx = t.x + w.x * ch + w.z * sh;
        const wz = t.z - w.x * sh + w.z * ch;
        this.skids.puffs.emit(
          wx,
          groundHeightAt(wx, wz) + 0.25,
          wz,
          (Math.random() - 0.5) * 0.8,
          0.5 + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.8,
          0.9 + Math.random() * 0.5,
          0.9,
          0,
        );
      }
    }
    void wet;
  }

  private setSqueal(slip: number, speed: number): void {
    const env = this.d.audio.feelEnv();
    if (!env) return;
    const quiet = env.calm || env.sacred || this.d.calm();
    const p = squealParams(slip, speed, quiet);
    if (!this.squeal) {
      if (p.gain <= 0) return;
      this.squeal = new SquealVoice(env.ctx, env.out, env.noise);
    }
    if (Math.abs(p.gain - this.lastSquealGain) < 0.004 && (p.gain > 0 || this.lastSquealGain === 0))
      return;
    this.lastSquealGain = p.gain;
    this.squeal.set(p);
  }

  // ---- FL03 -----------------------------------------------------------------------------------

  /** Every few tenths of a second: apply tier looks and the wreck power loss where they changed. */
  private scanDamage(dt: number): void {
    this.scan -= dt;
    if (this.scan > 0) return;
    this.scan = DAMAGE_SCAN;
    this.smoking.length = 0;
    const player = this.d.session.focus;
    for (const v of this.d.vehicles()) {
      if (!(v instanceof Vehicle) || v.spec.category !== 'road') continue;
      const tier = tierOf(this.d.damageOf(v)?.fraction ?? 0);
      if (this.visuals.tierOf(v.bodyObject) !== tier)
        this.visuals.apply(v.root, v.bodyObject, tier, v.spec.bodyLength);
      v.physics.powerScale = powerMultiplier(tier);
      if (smokeFor(tier).rate > 0 && v.root.position.distanceToSquared(player) < 60 * 60)
        this.smoking.push({ v, tier });
    }
  }

  /** Smoke rising from the bonnets of heavily damaged and wrecked vehicles near the player. */
  private smoke(dt: number): void {
    if (this.smoking.length === 0) return;
    this.engineSmokeAcc += dt;
    if (this.engineSmokeAcc < 0.1) return;
    const step = this.engineSmokeAcc;
    this.engineSmokeAcc = 0;
    for (const { v, tier } of this.smoking) {
      const { rate, shade } = smokeFor(tier);
      if (Math.random() > rate * step) continue;
      const p = v.root.position;
      const h = v.physics.heading();
      const front = v.spec.bodyLength * 0.33;
      this.skids.puffs.emit(
        p.x + Math.sin(h) * front,
        p.y + v.spec.half.y + 0.3,
        p.z + Math.cos(h) * front,
        (Math.random() - 0.5) * 0.4,
        1.1 + Math.random() * 0.7,
        (Math.random() - 0.5) * 0.4,
        1.8 + Math.random() * 0.8,
        0.7,
        shade,
      );
    }
  }

  dispose(): void {
    this.skids.dispose();
    this.d.scene.remove(this.skids.group);
    this.d.audio.onSound = null;
  }
}
