/**
 * Road life: everything that happens to the player's vehicle on the street.
 *  - V04 speed cameras and red-light cameras that issue fines (payable at the traffic booth)
 *  - V05 parking bays with a "Parked!" score
 *  - V08 headlights, brake lights and indicators for the player's vehicle and for traffic
 *  - U09 the Backslash camera cycle (chase / cockpit / cinematic)
 * game.ts creates one hub and calls `update` each frame.
 */
import * as THREE from 'three';
import { BeaconPool } from '../activities/activityMarkers';
import { KEY_PREFIX, readJson, safeStore, writeJson } from '../activities/common';
import {
  CameraCooldowns,
  FineBook,
  RED_LIGHT_CROSSINGS,
  SPEED_ZONES,
  checkSpeedZone,
  isExempt,
  isRedLightViolation,
  redLightFine,
  type Fine,
} from '../activities/fines';
import { PARKING_BAYS, ParkingTracker, type ParkedResult } from '../activities/parking';
import { pavementNear } from '../activities/pavement';
import {
  buildBooth,
  buildCameraPost,
  buildParkingBays,
  type CameraPost,
} from '../activities/roadLifeVisuals';
import type { Traffic } from '../npc/traffic';
import type { TrafficLights } from '../npc/trafficLights';
import { VehicleLights, blinkPhase, indicatorFor, isBraking, lightsOn } from '../vehicles/lights';
import type { IndicatorSide } from '../vehicles/lights';
import type { VehicleLike } from '../vehicles/vehicleLike';
import { CAMERA_MODE_LABEL, nextCameraMode, saveCameraMode } from './cameraModes';
import type { Input } from './input';
import type { PlaySession } from './playSession';
import { injectRoadLifeCss } from './roadLifeCss';

export interface RoadLifeDeps {
  scene: THREE.Scene;
  session: PlaySession;
  input: Input;
  traffic: Traffic;
  lights: TrafficLights;
  hour(): number;
  rain(): number;
  photoActive(): boolean;
  getMoney(): number;
  addMoney(d: number): void;
  addXp(n: number): void;
  toast(bn: string, en: string, kind: 'good' | 'bad' | 'info', ms: number): void;
  /** Menu or a panel is open: do not react to keys. */
  blocked(): boolean;
}

const K_FINES = KEY_PREFIX + 'fines';

export class RoadLifeHub {
  readonly fines: FineBook;
  readonly parking = new ParkingTracker();
  readonly group = new THREE.Group();
  /** Where fines are paid (a traffic booth on the Strand Road pavement). */
  readonly booth: { x: number; z: number };

  private readonly store = safeStore();
  private readonly cooldowns = new CameraCooldowns();
  private readonly posts: { post: CameraPost; flashLeft: number }[] = [];
  private readonly redCams: { crossing: number; prevAlong: number | null; post: number }[] = [];
  private readonly speedPosts = new Map<string, number>();
  private readonly beacon = new BeaconPool(1, 0x4da3ff, 3, true, 300);
  private readonly finesEl = document.createElement('div');
  private readonly parkEl = document.createElement('div');
  private readonly flashEl = document.createElement('div');
  private readonly lamps = new WeakMap<VehicleLike, VehicleLights>();
  private lit: VehicleLike | null = null;
  private indSide: IndicatorSide = null;
  private indHold = 0;
  private clock = 0;
  private boothHinted = false;
  private lastVehicle: VehicleLike | null = null;
  private lastPay = -99;

  constructor(private readonly d: RoadLifeDeps) {
    injectRoadLifeCss();
    this.fines = FineBook.fromJSON(readJson(this.store, K_FINES), (b) =>
      writeJson(this.store, K_FINES, b.toJSON()),
    );
    this.group.name = 'road-life';

    // Speed cameras.
    for (const z of SPEED_ZONES) {
      const p = buildCameraPost(z.post.x, z.post.z, z.x, z.z, false);
      this.speedPosts.set(z.id, this.posts.length);
      this.posts.push({ post: p, flashLeft: 0 });
      this.group.add(p.group);
    }
    // Red-light cameras at a few crossings.
    for (const idx of RED_LIGHT_CROSSINGS) {
      const c = d.lights.crossings[idx];
      if (!c) continue;
      const off = c.half + 1.8;
      const px = c.x + c.nx * off + c.tx * 4;
      const pz = c.z + c.nz * off + c.tz * 4;
      const p = buildCameraPost(px, pz, c.x, c.z, true);
      this.redCams.push({ crossing: idx, prevAlong: null, post: this.posts.length });
      this.posts.push({ post: p, flashLeft: 0 });
      this.group.add(p.group);
    }

    this.group.add(buildParkingBays(PARKING_BAYS));

    // Traffic booth + beacon.
    const spot = pavementNear(68, 120);
    this.booth = { x: spot.x, z: spot.z };
    const booth = buildBooth();
    booth.position.set(spot.x, 0, spot.z);
    this.group.add(booth, this.beacon.group);
    this.beacon.set(0, this.booth);

    d.scene.add(this.group);

    this.finesEl.id = 'fines-due';
    this.finesEl.hidden = true;
    this.parkEl.id = 'park-chip';
    this.parkEl.hidden = true;
    this.flashEl.id = 'camera-flash';
    document.body.append(this.finesEl, this.parkEl, this.flashEl);
    this.renderFines();
  }

  // ---- per frame ---------------------------------------------------------------------------

  update(dt: number, time: number): void {
    const d = this.d;
    const s = d.session;
    this.clock += dt;
    const car = s.mode === 'driving' ? s.current : null;
    const road = car && car.spec.category === 'road' ? car : null;

    this.updateCameraKey(car);
    this.updateLamps(dt, road, time);
    if (road) {
      this.checkCameras(road, time);
      this.updateParking(dt, road);
    } else {
      this.parking.update(dt, this.clock, null);
      this.parkEl.hidden = true;
      this.redCams.forEach((r) => (r.prevAlong = null));
    }
    this.updateBooth(road);
    this.beacon.update(this.clock);
    for (const p of this.posts) {
      if (p.flashLeft > 0) {
        p.flashLeft -= dt;
        p.post.flash.visible = p.flashLeft > 0;
      }
    }
    this.lastVehicle = road;
  }

  // ---- U09 camera ----------------------------------------------------------------------------

  private updateCameraKey(car: VehicleLike | null): void {
    const cam = this.d.session.camera;
    cam.suspendModes = this.d.photoActive();
    if (!this.d.input.pressed('Backslash') || this.d.blocked() || !car) return;
    cam.mode = nextCameraMode(cam.mode);
    saveCameraMode(cam.mode);
    const l = CAMERA_MODE_LABEL[cam.mode];
    this.d.toast(l.bn, `${l.en} (\\ to change)`, 'info', 1500);
  }

  // ---- V08 lights ----------------------------------------------------------------------------

  private updateLamps(dt: number, car: VehicleLike | null, time: number): void {
    const d = this.d;
    const on = lightsOn(d.hour(), d.rain());
    d.traffic.headlights = on;
    if (this.lit && this.lit !== car) {
      this.lamps
        .get(this.lit)
        ?.set({ headlights: false, braking: false, indicator: null, blink: 0 });
    }
    this.lit = car;
    if (!car) return;
    let lamps = this.lamps.get(car);
    if (!lamps) {
      lamps = new VehicleLights(car.spec);
      car.root.add(lamps.group);
      this.lamps.set(car, lamps);
    }
    const input = car.physics.input;
    const speed = car.physics.forwardSpeed();
    const side = indicatorFor(input.steer, speed);
    if (side) {
      this.indSide = side;
      this.indHold = 1.1;
    } else {
      this.indHold -= dt;
      if (this.indHold <= 0) this.indSide = null;
    }
    lamps.set({
      headlights: on,
      braking: isBraking(speed, input.throttle, !!input.handbrake),
      indicator: this.indSide,
      blink: blinkPhase(time),
    });
  }

  // ---- V04 fines -----------------------------------------------------------------------------

  private checkCameras(car: VehicleLike, time: number): void {
    const p = car.position;
    const kmh = car.speedKmh;
    const exempt = isExempt(car.spec);

    for (const z of SPEED_ZONES) {
      const fine = checkSpeedZone(z, p, kmh, exempt, this.cooldowns, this.clock);
      if (fine) this.issue(fine, this.speedPosts.get(z.id));
    }

    if (car !== this.lastVehicle) this.redCams.forEach((r) => (r.prevAlong = null));
    for (const r of this.redCams) {
      const c = this.d.lights.crossings[r.crossing];
      if (!c) continue;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const along = dx * c.tx + dz * c.tz;
      const lateral = dx * c.nx + dz * c.nz;
      const near = Math.abs(dx) < 40 && Math.abs(dz) < 40;
      if (near && r.prevAlong !== null && !exempt) {
        const cid = `red-${r.crossing}`;
        const violation = isRedLightViolation({
          prevAlong: r.prevAlong,
          along,
          lateral,
          half: c.half,
          speedKmh: kmh,
          redNow: this.d.lights.state(r.crossing, time) === 'red',
          redBefore: this.d.lights.state(r.crossing, time - 1.5) === 'red',
        });
        if (violation && this.cooldowns.ready(cid, this.clock)) {
          this.cooldowns.trigger(cid, this.clock);
          this.issue(
            {
              amount: redLightFine(kmh),
              kind: 'red',
              where: { bn: 'লাল বাতির ক্যামেরা', en: 'Red-light camera' },
              speedKmh: kmh,
            },
            r.post,
          );
        }
      }
      r.prevAlong = near ? along : null;
    }
  }

  private issue(f: Fine, postIndex: number | undefined): void {
    this.fines.issue(f.amount);
    this.renderFines();
    if (postIndex !== undefined) {
      const p = this.posts[postIndex];
      if (p) {
        p.flashLeft = 0.3;
        p.post.flash.visible = true;
      }
    }
    this.flashEl.classList.remove('on');
    void this.flashEl.offsetWidth; // restart the animation
    this.flashEl.classList.add('on');
    const kmh = Math.round(f.speedKmh);
    const bn =
      f.kind === 'speed'
        ? `📸 স্পিড ক্যামেরা! জরিমানা ₹${f.amount}`
        : `📸 লাল বাতি পার! জরিমানা ₹${f.amount}`;
    const en =
      f.kind === 'speed'
        ? `${f.where.en}: ${kmh} km/h in a ${f.limitKmh} zone · pay at the traffic booth`
        : `Ran a red light at ${kmh} km/h · pay at the traffic booth`;
    this.d.toast(bn, en, 'bad', 4200);
  }

  private renderFines(): void {
    const due = this.fines.due;
    this.finesEl.hidden = due <= 0;
    if (due > 0) {
      this.finesEl.innerHTML = `জরিমানা বাকি · Fines due ₹${due.toLocaleString('en-IN')}<small>Pay at the blue traffic booth</small>`;
    }
  }

  private updateBooth(car: VehicleLike | null): void {
    const s = this.d.session;
    if (s.mode === 'riding' || this.fines.due <= 0) return;
    const p = car ? car.position : s.player.position;
    const dist = Math.hypot(p.x - this.booth.x, p.z - this.booth.z);
    const slow = !car || car.speedKmh < 25;
    if (dist < 80 && !this.boothHinted) {
      this.boothHinted = true;
      this.d.toast(
        'ট্রাফিক বুথ কাছেই',
        `Traffic booth nearby: step into the blue ring to pay your ₹${this.fines.due} fines`,
        'info',
        3200,
      );
    } else if (dist > 160) this.boothHinted = false;
    if (dist < 3.5 && slow && this.clock - this.lastPay > 3) {
      const paid = this.fines.pay(this.d.getMoney());
      this.lastPay = this.clock;
      this.renderFines();
      if (paid > 0) {
        this.d.addMoney(-paid);
        this.d.toast(
          `জরিমানা মিটিয়েছ ₹${paid}`,
          this.fines.due > 0
            ? `Paid ₹${paid}; ₹${this.fines.due} still due`
            : `Fines paid: ₹${paid}. All clear!`,
          'good',
          3200,
        );
      } else {
        this.d.toast('টাকা নেই', `Not enough money to pay ₹${this.fines.due}`, 'bad', 2400);
      }
    }
  }

  // ---- V05 parking ---------------------------------------------------------------------------

  private updateParking(dt: number, car: VehicleLike): void {
    const p = car.position;
    const res = this.parking.update(dt, this.clock, {
      x: p.x,
      z: p.z,
      heading: car.physics.heading(),
      speed: car.physics.forwardSpeed(),
      length: car.spec.bodyLength,
    });
    const prog = this.parking.progress;
    this.parkEl.hidden = prog <= 0;
    if (prog > 0) this.parkEl.textContent = `পার্কিং… Parking ${Math.round(prog * 100)}%`;
    if (res) this.onParked(res);
  }

  private onParked(r: ParkedResult): void {
    this.d.addMoney(r.reward.money);
    this.d.addXp(r.reward.xp);
    const grade = { perfect: 'Perfect', great: 'Great', good: 'Good', ok: 'OK' }[r.score.grade];
    this.d.toast(
      `🅿️ পার্ক করা হয়েছে! ${r.score.accuracy}%`,
      `Parked! ${grade} · angle ${r.score.angle}% · centring ${r.score.centring}% · +₹${r.reward.money}, +${r.reward.xp} XP · ${r.bay.site.en}`,
      'good',
      3800,
    );
  }
}
