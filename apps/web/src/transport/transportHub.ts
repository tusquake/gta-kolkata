/**
 * Transport realism hub (round 3): everything that makes getting around the city feel run by
 * people. game.ts creates one and calls `pre()` before the session update and `update()` after the
 * NPC step.
 *  - TR01 bus stops and a ridable bus with a conductor
 *  - TR02 timetables and stop announcements
 *  - TR03 traffic police on point duty at busy crossings
 *  - TR04 horn language (tap / long / double)
 *  - TR05 breakdown towing (phone > Travel > Tow)
 * Pure rules live in the sibling modules; this class owns the markers, figures and the glue.
 */
import * as THREE from 'three';
import { RED_LIGHT_CROSSINGS, isExempt, type FineBook } from '../activities/fines';
import { FUEL_STATIONS, REPAIR_SHOPS } from '../activities/fuel';
import type { ActivitiesHub } from '../activities/activitiesHub';
import { CharacterModel } from '../characters/characterModel';
import type { DialogueLine } from '../dialogue/types';
import type { Input } from '../core/input';
import type { PlaySession } from '../core/playSession';
import { TRAM_STOPS, TRAM_LINE_Z, type Tram } from '../npc/tram';
import { ROUTE_DEFS } from '../npc/routes';
import type { Traffic } from '../npc/traffic';
import type { TrafficLights } from '../npc/trafficLights';
import { groundHeightAt } from '../world/terrain';
import { groundOffset, TRUCK } from '../vehicles/vehicleSpecs';
import type { VehicleLike } from '../vehicles/vehicleLike';
import { BUS_STOP_DEFS, BusRide, isStanding, riderView } from './busRoute';
import { HornClassifier, type HornKind } from './horn';
import {
  handSignalFine,
  pickPoliceCrossings,
  policeOnDuty,
  ranHandSignal,
  signalAt,
  signalToLight,
  type HandSignal,
} from './handSignal';
import {
  TRAM_PLACES,
  announcement,
  dwellSeconds,
  etaLabel,
  etaMinutes,
  pingPongEta,
  type AnnouncementKind,
} from './timetable';
import {
  TOW_REFUEL,
  TOW_REPAIR,
  TowJob,
  dist,
  nearestSite,
  towFare,
  towOffer,
  type Pt,
} from './towing';
import { buildBusStop, buildTowTruck } from './transportVisuals';

export interface TransportDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  session: PlaySession;
  input: Input;
  traffic: Traffic;
  lights: TrafficLights;
  tram: Tram;
  act: ActivitiesHub;
  fines: FineBook;
  hour(): number;
  getMoney(): number;
  addMoney(d: number): void;
  toast(bn: string, en: string, kind: 'good' | 'bad' | 'info', ms: number): void;
  /** Shows and voices a ready-made dialogue line. */
  show(line: DialogueLine): void;
  /** Picks a line from the dialogue data for a context. */
  say(context: string): void;
  chime(up: boolean): void;
  freeFly(): boolean;
  /** Menu or a panel is open: do not react to keys. */
  blocked(): boolean;
}

interface Stop {
  id: string;
  index: number;
  centre: Pt;
  /** Where the shelter stands (kerb, left of the carriageway) and where you step off. */
  kerb: Pt;
  step: Pt;
  routeId: string;
}

interface Officer {
  crossing: number;
  model: CharacterModel;
  signal: HandSignal;
  fineable: boolean;
  prevAlong: number | null;
  /** Seconds before this officer may fine again. */
  cooldown: number;
}

/** Tram line ends the tram turns round at (npc/tram.ts X_MIN + 8, X_MAX - 8). */
const TRAM_LO = 88;
const TRAM_HI = 412;
const BOARD_RANGE = 5;
const CHIP_RANGE = 16;

const CSS = `
#transport-chip{position:fixed;left:50%;bottom:132px;transform:translateX(-50%);z-index:20;
 background:rgba(18,24,34,.82);color:#fff;border-radius:10px;padding:6px 14px;font:13px/1.35 system-ui,sans-serif;
 pointer-events:none;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.35)}
#transport-chip small{display:block;opacity:.75;font-size:11px}
#transport-chip[hidden]{display:none}`;

export class TransportHub {
  readonly group = new THREE.Group();
  readonly horn = new HornClassifier();
  /** Called with each recognised horn (game.ts plays the sound and applies the effects). */
  onHorn: (kind: HornKind) => void = () => undefined;

  readonly stops: Stop[] = [];
  private ride: {
    ride: BusRide;
    busId: number;
    departed: boolean;
    stillFor: number;
    standing: boolean;
    clock: number;
    farePrompted: boolean;
  } | null = null;
  private readonly chip = document.createElement('div');
  private chipTimer = 0;
  private dutyTimer = 0;
  private readonly officers: Officer[] = [];
  private clock = 0;
  private tramAnnounced = -1;
  private readonly busWaiting = new Set<number>();
  private lastVehicle: VehicleLike | null = null;
  private tow: { job: TowJob; car: VehicleLike; truck: ReturnType<typeof buildTowTruck> } | null =
    null;
  private towStatus = '';

  constructor(private readonly d: TransportDeps) {
    this.group.name = 'transport';
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.chip.id = 'transport-chip';
    this.chip.hidden = true;
    document.body.appendChild(this.chip);

    this.buildStops();
    this.buildOfficers();
    d.scene.add(this.group);
    d.act.towHook = { model: () => this.towModel(), call: () => this.callTow() };
  }

  // ---- setup -----------------------------------------------------------------------------------

  private buildStops(): void {
    const { traffic } = this.d;
    const pts = BUS_STOP_DEFS.map((def) => {
      const rd = ROUTE_DEFS.find((r) => r.id === def.route);
      if (!rd) return null;
      const a = rd.pts[def.edge]!;
      const b = rd.pts[(def.edge + 1) % rd.pts.length]!;
      return { def, x: a[0] + (b[0] - a[0]) * def.t, z: a[1] + (b[1] - a[1]) * def.t };
    });
    const valid = pts.filter((p): p is NonNullable<typeof p> => !!p);
    const arcs = traffic.registerBusStops(
      valid.map((p) => ({ routeId: p.def.route, x: p.x, z: p.z })),
    );
    traffic.ensureBuses([...new Set(valid.map((p) => p.def.route))]);
    valid.forEach((p, i) => {
      const route = traffic.routeById(p.def.route);
      if (!route) return;
      const q = route.at(arcs[i]!);
      const kerb = { x: q.x + q.nx * (q.half + 1.6), z: q.z + q.nz * (q.half + 1.6) };
      const step = { x: q.x + q.nx * (q.half + 3.6), z: q.z + q.nz * (q.half + 3.6) };
      const shelter = buildBusStop();
      shelter.position.set(kerb.x, q.y, kerb.z);
      // The shelter's back faces away from the road: its +z faces the carriageway (right normal).
      shelter.rotation.y = Math.atan2(-q.nx, -q.nz);
      this.group.add(shelter);
      this.stops.push({
        id: p.def.id,
        index: i,
        centre: { x: q.x, z: q.z },
        kerb,
        step,
        routeId: p.def.route,
      });
    });
  }

  private buildOfficers(): void {
    const { lights } = this.d;
    const picks = pickPoliceCrossings(
      lights.crossings.map((c) => ({ index: c.index, half: c.half })),
      6,
    );
    for (const index of picks) {
      const c = lights.crossings[index]!;
      const model = new CharacterModel(0xf4f1e6, 0xb87c52, 0xe9e6d8, {
        style: 'uniform',
        hair: 'cap',
        accent: 0x1b3a6b,
      });
      model.setDetail(true);
      // Stand just right of the centre line (cars keep to the left lane), facing the traffic.
      model.root.position.set(c.x - c.nx * 1.0, c.y, c.z - c.nz * 1.0);
      model.root.rotation.y = Math.atan2(-c.tx, -c.tz);
      model.root.visible = false;
      this.group.add(model.root);
      this.officers.push({
        crossing: index,
        model,
        signal: 'go',
        fineable: !RED_LIGHT_CROSSINGS.includes(index),
        prevAlong: null,
        cooldown: 0,
      });
    }
  }

  // ---- per frame -------------------------------------------------------------------------------

  /** Before the play session steps: F boards a waiting bus (and keeps the hijack from firing). */
  pre(): void {
    const { session, input } = this.d;
    if (this.ride || session.mode !== 'onFoot' || this.d.blocked() || !input.pressed('KeyF'))
      return;
    const p = session.player.position;
    const car = this.d.traffic.nearestCar(p.x, p.z, BOARD_RANGE);
    if (!car || car.spec.id !== 'bus') return;
    const st = this.d.traffic.busState(car.id);
    if (!st) return;
    input.consume('KeyF');
    if (st.atStop < 0) {
      this.d.toast(
        'বাস স্টপে থামলে উঠুন',
        'Board when the bus is standing at its stop',
        'info',
        1800,
      );
      return;
    }
    this.board(car.id, st.atStop);
  }

  update(dt: number, time: number): void {
    this.clock = time;
    const { session, traffic, tram } = this.d;
    const hour = this.d.hour();

    // Timetable-driven waiting times (cheap; refreshed a few times a second).
    this.dutyTimer -= dt;
    if (this.dutyTimer <= 0) {
      this.dutyTimer = 2;
      traffic.busDwell = dwellSeconds(hour, 'bus');
      tram.dwellSeconds = dwellSeconds(hour, 'tram');
    }

    // Horn language.
    const driving = session.mode === 'driving' && !this.d.blocked();
    const kind = this.horn.update(driving && this.d.input.isDown('KeyH'), time);
    if (kind) this.onHorn(kind);

    if (session.mode === 'driving' && session.current) this.lastVehicle = session.current;

    this.updateRide(dt);
    this.updatePolice(dt, time, hour);
    this.updateTow(dt);
    this.chipTimer -= dt;
    if (this.chipTimer <= 0) {
      this.chipTimer = 0.25;
      this.updateAnnouncements();
      this.updateChip();
    }
  }

  // ---- TR01 bus ride ---------------------------------------------------------------------------

  private board(busId: number, stopIndex: number): void {
    const { session } = this.d;
    this.ride = {
      ride: new BusRide(stopIndex),
      busId,
      departed: false,
      stillFor: 0,
      standing: isStanding(this.d.hour()),
      clock: 0,
      farePrompted: false,
    };
    session.player.setActive(false);
    session.controlsEnabled = false;
    session.cameraEnabled = false;
    this.chip.hidden = true;
    this.d.toast(
      'বাসে উঠলেন',
      this.ride.standing ? 'You squeeze in and stand' : 'You take a seat',
      'info',
      2200,
    );
    this.d.say('bus-ride-fare');
  }

  private updateRide(dt: number): void {
    const r = this.ride;
    if (!r) return;
    const { session, camera, traffic, input } = this.d;
    const st = traffic.busState(r.busId);
    if (!st) {
      this.alight(null);
      return;
    }
    r.clock += dt;
    const info = st.info;
    // Keep the (hidden) player with the bus so the city streams around it.
    // Offset 3 m to the kerb side so traffic does not mistake the hidden player for an obstacle.
    session.player.teleport({
      x: info.x + Math.cos(info.heading) * 3,
      y: info.y + 1,
      z: info.z - Math.sin(info.heading) * 3,
    });

    const ev = r.ride.update(st.atStop, st.next, st.toNext);
    if (ev) {
      const stop = this.stops[ev.stop];
      if (ev.kind === 'depart') {
        r.departed = true;
        this.d.say('bus-ride-depart');
      } else if (stop) {
        this.speakStop(ev.kind === 'arrive' ? 'arrive' : 'next', stop);
        if (ev.kind === 'arrive') this.d.chime(true);
      }
    }
    r.stillFor = info.speed < 0.3 && st.atStop < 0 ? r.stillFor + dt : 0;

    // Cabin camera: seated or standing, a gentle sway, looking along the bus.
    const view = riderView(r.standing);
    const fx = Math.sin(info.heading);
    const fz = Math.cos(info.heading);
    const sway = Math.sin(r.clock * 1.7) * view.sway + Math.sin(info.speed * r.clock * 0.9) * 0.01;
    camera.position.set(
      info.x + fx * 1.2 + fz * (0.5 + sway),
      info.y + 0.3 + view.eye,
      info.z + fz * 1.2 - fx * (0.5 + sway),
    );
    camera.lookAt(
      camera.position.x + fx * 10 + fz * Math.sin(r.clock * 0.25) * 3,
      camera.position.y - 0.25,
      camera.position.z + fz * 10 - fx * Math.sin(r.clock * 0.25) * 3,
    );

    const canGetOff = st.atStop >= 0 && (r.departed || r.ride.stopsRidden > 0);
    const stuck = r.stillFor > 6;
    if (!this.d.blocked() && input.pressed('KeyF') && (canGetOff || stuck)) {
      this.alight(canGetOff ? this.stops[st.atStop]! : null);
    }
    this.chip.hidden = false;
    const next = this.stops[st.next];
    const here = this.stops[st.atStop];
    this.chip.innerHTML = '';
    const line = document.createElement('div');
    line.textContent = canGetOff
      ? `${here?.id ? stopName(here) : ''} · F  নামুন · Get off`
      : stuck
        ? 'F  নামুন · Get off here (bus is stuck)'
        : next
          ? `🚌 পরের স্টপ · Next stop: ${stopName(next)} (${Math.max(0, Math.round(st.toNext))} m)`
          : '🚌 বাসে আছেন · On the bus';
    const small = document.createElement('small');
    small.textContent = `ভাড়া · Fare ₹${r.ride.fare}`;
    this.chip.append(line, small);
  }

  private alight(stop: Stop | null): void {
    const r = this.ride;
    if (!r) return;
    this.ride = null;
    const { session, traffic } = this.d;
    const st = traffic.busState(r.busId);
    const paid = r.ride.collect(this.d.getMoney());
    if (paid > 0) this.d.addMoney(-paid);
    const at =
      stop?.step ??
      (st
        ? {
            x: st.info.x + Math.cos(st.info.heading) * 4,
            z: st.info.z - Math.sin(st.info.heading) * 4,
          }
        : { x: session.player.position.x, z: session.player.position.z });
    session.forceOnFoot({ x: at.x, y: 1.4, z: at.z });
    session.controlsEnabled = !this.d.freeFly();
    session.cameraEnabled = !this.d.freeFly();
    this.chip.hidden = true;
    const short = paid < r.ride.fare;
    this.d.toast(
      short ? 'ভাড়া কম পড়ল' : 'ভাড়া মিটিয়ে দিলেন',
      short ? `Short of the fare: paid ₹${paid} of ₹${r.ride.fare}` : `Fare paid: ₹${paid}`,
      short ? 'info' : 'good',
      2600,
    );
  }

  get riding(): boolean {
    return this.ride !== null;
  }

  // ---- TR02 announcements and stop sign --------------------------------------------------------

  private speakStop(kind: AnnouncementKind, stop: Stop): void {
    const def = BUS_STOP_DEFS.find((s) => s.id === stop.id);
    if (!def) return;
    this.show(`bus-${kind}-${stop.id}`, announcement(kind, def.name), 'bus-conductor');
  }

  private show(id: string, a: ReturnType<typeof announcement>, speaker: string): void {
    this.d.show({
      id,
      category: 'conductor',
      context: speaker === 'tram-conductor' ? 'tram-conductor' : 'bus-conductor',
      speaker,
      reviewed: false,
      ...a,
    });
  }

  private updateAnnouncements(): void {
    if (this.ride) return;
    const { session, traffic, tram } = this.d;
    const p = session.focus;
    // A bus pulling into a stop near the player: chime and call out the name.
    for (const s of this.stops) {
      const near = Math.hypot(p.x - s.centre.x, p.z - s.centre.z) < 30;
      const here = traffic.nextBusEta(s.index) === 0;
      if (here && !this.busWaiting.has(s.index)) {
        this.busWaiting.add(s.index);
        if (near) {
          this.d.chime(true);
          this.speakStop('arrive', s);
        }
      } else if (!here) this.busWaiting.delete(s.index);
    }
    // The tram arriving at one of its stops.
    const idx = TRAM_STOPS.findIndex((x) => Math.abs(tram.x - x) < 2);
    if (tram.speed < 0.3 && idx >= 0 && this.tramAnnounced !== idx) {
      this.tramAnnounced = idx;
      const near = Math.hypot(p.x - tram.x, p.z - TRAM_LINE_Z) < 45;
      if (near) {
        this.d.chime(true);
        window.setTimeout(() => this.d.chime(false), 280);
        this.show(
          `tram-arrive-${idx}`,
          announcement('tram-arrive', TRAM_PLACES[idx]!),
          'tram-conductor',
        );
      }
    } else if (tram.speed > 1) this.tramAnnounced = -1;
  }

  /** "Next in N min" for the stop the player stands at (bus stop or tram stop). */
  private updateChip(): void {
    if (this.ride) return;
    const { session, traffic, tram } = this.d;
    if (session.mode !== 'onFoot' || this.d.blocked()) {
      this.chip.hidden = true;
      return;
    }
    const p = session.player.position;
    let text = '';
    let sub = '';
    let best = CHIP_RANGE;
    for (const s of this.stops) {
      const dd = Math.hypot(p.x - s.kerb.x, p.z - s.kerb.z);
      if (dd >= best) continue;
      best = dd;
      const eta = traffic.nextBusEta(s.index);
      const mins = eta === Infinity ? null : etaMinutes(eta);
      const lab = etaLabel(mins, 'bus');
      const def = BUS_STOP_DEFS.find((x) => x.id === s.id)!;
      text = `🚌 ${def.name.bn} · ${def.name.en}`;
      sub = `${lab.bn} · ${lab.en}${mins === 0 ? ' · F  উঠুন · Board' : ''}`;
    }
    TRAM_STOPS.forEach((x, i) => {
      const dd = Math.hypot(p.x - x, p.z - (TRAM_LINE_Z + 9.4));
      if (dd >= best) return;
      best = dd;
      const eta = pingPongEta(tram.x, tram.dir, x, TRAM_LO, TRAM_HI, Math.max(tram.speed, 7));
      const here = Math.abs(tram.x - x) < 2 && tram.speed < 0.5;
      const lab = etaLabel(here ? 0 : etaMinutes(eta), 'tram');
      const place = TRAM_PLACES[i]!;
      text = `🚋 ${place.bn} · ${place.en}`;
      sub = `${lab.bn} · ${lab.en}`;
    });
    if (!text) {
      this.chip.hidden = true;
      return;
    }
    this.chip.hidden = false;
    this.chip.innerHTML = '';
    const a = document.createElement('div');
    a.textContent = text;
    const b = document.createElement('small');
    b.textContent = sub;
    this.chip.append(a, b);
  }

  // ---- TR03 police -----------------------------------------------------------------------------

  private updatePolice(dt: number, time: number, hour: number): void {
    const duty = policeOnDuty(hour);
    const { session, lights } = this.d;
    const car = session.mode === 'driving' ? session.current : null;
    const f = session.focus;
    for (const o of this.officers) {
      const c = lights.crossings[o.crossing]!;
      o.cooldown -= dt;
      const prev = o.signal;
      if (!duty) {
        if (o.model.root.visible) {
          o.model.root.visible = false;
          lights.setOverride(o.crossing, null);
        }
        o.prevAlong = null;
        continue;
      }
      o.model.root.visible = true;
      o.signal = signalAt(time, c.offset);
      lights.setOverride(o.crossing, signalToLight(o.signal));
      if (Math.hypot(f.x - c.x, f.z - c.z) < 90) {
        o.model.animate(dt, 0, false);
        o.model.setSignal(o.signal, time);
      }
      // Running a hand-signalled stop earns a small fine (crossings with a camera fine by camera).
      if (!car || !o.fineable || isExempt(car.spec)) {
        o.prevAlong = null;
        continue;
      }
      const dx = car.position.x - c.x;
      const dz = car.position.z - c.z;
      const along = dx * c.tx + dz * c.tz;
      const lateral = dx * c.nx + dz * c.nz;
      if (
        o.prevAlong !== null &&
        o.prevAlong < 0 &&
        o.cooldown <= 0 &&
        ranHandSignal({
          prevAlong: o.prevAlong,
          along,
          lateral,
          half: c.half,
          speedKmh: car.speedKmh,
          signal: o.signal,
          prevSignal: prev,
        })
      ) {
        const amount = handSignalFine(car.speedKmh);
        this.d.fines.issue(amount);
        o.cooldown = 25;
        this.d.toast(
          'পুলিশের ইশারা অমান্য!',
          `Ran a police hand signal: fine ₹${amount} (pay at the traffic booth)`,
          'bad',
          3200,
        );
      }
      o.prevAlong = along;
    }
  }

  /** Whether a long honk may stir up chaos right now (rate-limited). */
  longHornReady(time: number): boolean {
    return this.horn.longEffectReady(time);
  }

  /** The officers (for tests and debugging). */
  get officerCount(): number {
    return this.officers.length;
  }

  // ---- TR05 towing -----------------------------------------------------------------------------

  /** The vehicle a tow would collect: the one being driven, else the last one driven. */
  private towVehicle(): VehicleLike | null {
    const { session } = this.d;
    const v = session.mode === 'driving' ? session.current : this.lastVehicle;
    return v && session.vehicles.includes(v) && v.spec.category === 'road' ? v : null;
  }

  private towModel(): { enabled: boolean; fare: number; reason: string; status: string } {
    const v = this.towVehicle();
    const here = v ? { x: v.position.x, z: v.position.z } : null;
    const site = here ? nearestSite(here, [...FUEL_STATIONS, ...REPAIR_SHOPS]) : null;
    const fare = here && site ? towFare(dist(here, site)) : towFare(0);
    const s = v ? this.d.act.vehicleStatus(v) : { tankEmpty: false, damage: 0 };
    const offer = towOffer({
      hasVehicle: !!v && !!site,
      tankEmpty: s.tankEmpty,
      damage: s.damage,
      money: this.d.getMoney(),
      fare,
      jobActive: this.tow !== null,
    });
    return { enabled: offer.enabled, fare, reason: offer.reason, status: this.towStatus };
  }

  private callTow(): string {
    const m = this.towModel();
    const v = this.towVehicle();
    if (!m.enabled || !v) return m.reason || 'No tow available';
    const here = { x: v.position.x, z: v.position.z };
    const site = nearestSite(here, [...FUEL_STATIONS, ...REPAIR_SHOPS])!;
    const job = new TowJob(here, site, v.physics.heading() + Math.PI / 2);
    const truck = buildTowTruck();
    this.group.add(truck.root);
    this.tow = { job, car: v, truck };
    this.d.addMoney(-m.fare);
    this.d.toast(
      'টো ট্রাক আসছে',
      `Tow truck called: ₹${m.fare}. It will take you to ${site.name.en}.`,
      'info',
      3500,
    );
    return `Tow truck on its way (₹${m.fare})`;
  }

  private updateTow(dt: number): void {
    const t = this.tow;
    if (!t) return;
    const { job, car, truck } = t;
    if (!this.d.session.vehicles.includes(car)) {
      this.endTow(true);
      return;
    }
    const finished = job.step(dt);
    const y = groundHeightAt(job.truck.x, job.truck.z) - groundOffset(TRUCK) + 0.02;
    truck.root.position.set(job.truck.x, y, job.truck.z);
    truck.root.rotation.y = job.heading;
    truck.roll(this.clock * 3);
    this.towStatus =
      job.phase === 'arriving'
        ? `Truck arriving (${Math.ceil(dist(job.truck, job.car) / 14)} s)`
        : job.phase === 'hooking'
          ? 'Hooking up your vehicle'
          : job.phase === 'dragging'
            ? 'Towing to the garage'
            : job.phase === 'servicing'
              ? 'Servicing'
              : '';
    if (job.phase === 'dragging' || job.phase === 'hooking') {
      const body = car.physics.body;
      const pos = body.translation();
      if (job.phase === 'dragging')
        body.setTranslation({ x: job.car.x, y: Math.max(pos.y, 0.6), z: job.car.z }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      if (job.phase === 'dragging') {
        const h = job.heading / 2;
        body.setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) }, true);
      }
    }
    if (finished) {
      this.d.act.serviceVehicle(car, TOW_REFUEL, TOW_REPAIR);
      this.d.toast(
        'গাড়ি ঠিক করা হয়েছে',
        'Delivered, refuelled and patched up a bit',
        'good',
        3000,
      );
    }
    if (!job.active) this.endTow(false);
  }

  private endTow(cancelled: boolean): void {
    const t = this.tow;
    if (!t) return;
    this.group.remove(t.truck.root);
    this.tow = null;
    this.towStatus = '';
    if (cancelled) this.d.toast('টো বাতিল', 'The tow was cancelled', 'info', 2000);
  }
}

function stopName(s: Stop): string {
  const def = BUS_STOP_DEFS.find((x) => x.id === s.id);
  return def ? `${def.name.bn} · ${def.name.en}` : '';
}
