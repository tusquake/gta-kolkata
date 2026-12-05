import * as THREE from 'three';
import type { Notify } from '../game/cultureHub';
import type { PlaySession } from '../core/playSession';
import type { Blip } from '../ui/minimap';
import { PhonePanel, type PhoneModel, type PhoneTab } from '../ui/phonePanel';
import { METRO_STATIONS } from '../metro/metroData';
import { STORY_NPCS, SPEAKERS_WITH_CHAT } from '../story/storyNpcs';
import { ALL_SITES, landmarkName } from '../world/landmarkSites';
import type { VehicleLike } from '../vehicles/vehicleLike';
import { BeaconPool, buildGhost, buildPump } from './activityMarkers';
import {
  KEY_PREFIX,
  dist,
  readJson,
  rupees,
  safeStore,
  writeJson,
  type Bi,
  type Pt,
} from './common';
import { APP_NAME, DeliveryGig, RESTAURANTS, type DeliveryEvent } from './deliveryGig';
import {
  Damage,
  FUEL_ENABLED,
  FUEL_STATIONS,
  FuelTank,
  REPAIR_SHOPS,
  REFUEL_LITRES_PER_SEC,
  affordableLitres,
  capacityOf,
  fuelCost,
  isPowered,
  siteAt,
  type RoadsideSite,
} from './fuel';
import { pavementBetween, pavementNear } from './pavement';
import { PROPERTIES, PropertyLedger, WAKE_HOUR, propertyById, sleepFrom } from './properties';
import { fareFor, quote, travelBlock, type TravelDestination } from './quickTravel';
import {
  MEDAL_NAME,
  RACES,
  RaceBook,
  RaceRun,
  START_RADIUS,
  ghostAt,
  medalTimes,
  raceById,
  raceLength,
} from './races';
import { TaxiGig, type TaxiEvent } from './taxiGig';

const lname = (id: string): Bi => {
  const n = landmarkName(id);
  return { bn: n.bengali, en: n.english };
};

const TAXI_IDS = ['taxi', 'ambassador'];
const K_PROPS = `${KEY_PREFIX}properties`;
const K_RACES = `${KEY_PREFIX}races`;
const K_GIGS = `${KEY_PREFIX}gigs`;
const SERVICE_SECONDS_REPAIR = 3;
const STRANDED_GIFT_AFTER = 25;

export interface ActivitiesDeps {
  scene: THREE.Scene;
  session: PlaySession;
  getMoney: () => number;
  /** Adds (or, if negative, removes) rupees. */
  addMoney: (delta: number) => void;
  notify: Notify;
  missionActive: () => boolean;
  wantedStars: () => number;
  sacred: () => boolean;
  /** Metro ride, mini-game, photo mode...: things that block quick travel and races. */
  busy: () => boolean;
  clock: { hour: number; set(h: number): void };
  preload: (x: number, z: number) => void;
  discovered: () => string[];
  openMap: () => void;
  /** Plays a dialogue context (e.g. `chat-thakuma`); false when nothing was said. */
  say: (context: string) => boolean;
  /** Called after sleeping at a flat: refill stamina/health and save the game. */
  onRest: () => void;
  chime?: (good: boolean) => void;
}

interface Service {
  kind: 'fuel' | 'repair';
  car: VehicleLike;
  t: number;
  dur: number;
  litres: number;
  cost: number;
  site: RoadsideSite;
}

interface GigStats {
  taxiTrips: number;
  taxiEarnings: number;
  bestStreak: number;
  deliveries: number;
  deliveryEarnings: number;
}

/**
 * Wires the activities and economy into the game: the phone (key 2), quick travel, taxi and
 * Khabar Express gigs, fuel and repairs, properties and the street race championship.
 * Pure logic lives in the sibling modules; this class owns the world markers, HUD bits and glue.
 */
export class ActivitiesHub {
  readonly phone: PhonePanel;
  readonly taxi: TaxiGig;
  readonly delivery: DeliveryGig;
  readonly ledger: PropertyLedger;
  readonly raceBook: RaceBook;
  /** Master switch mirrored from fuel.ts so tests and cheats can see it. */
  readonly fuelEnabled = FUEL_ENABLED;
  run: RaceRun | null = null;
  /** TR05: the tow service (transport hub) plugs into the phone's Travel tab here. */
  towHook: {
    model(): { enabled: boolean; fare: number; reason: string; status: string };
    call(): string;
  } | null = null;

  private readonly store = safeStore();
  private readonly tanks = new WeakMap<VehicleLike, FuelTank>();
  private readonly damage = new WeakMap<VehicleLike, Damage>();
  private service: Service | null = null;
  private inRing = new Set<string>();
  private lastHour: number;
  private prevSpeed = 0;
  private strandedFor = 0;
  private warnedDry = false;
  private raceCooldown = 0;
  private lastCar: VehicleLike | null = null;
  private note = '';
  private stats: GigStats;
  private phoneTimer = 0;
  private time = 0;
  private travelBusy = false;

  private readonly group = new THREE.Group();
  private readonly fuelRings = new BeaconPool(FUEL_STATIONS.length, 0x59d96b, 3, false, 260);
  private readonly repairRings = new BeaconPool(REPAIR_SHOPS.length, 0xf0a030, 3, false, 260);
  private readonly propRings = new BeaconPool(PROPERTIES.length, 0x6bb8ff, 2.2, true, 260);
  private readonly raceRings = new BeaconPool(RACES.length, 0xffe066, 4, true, 260);
  private readonly target = new BeaconPool(2, 0x33e6ff, 3, true, 1e9);
  private readonly ghost = buildGhost();
  private readonly hudEl = document.createElement('div');
  private readonly bannerEl = document.createElement('div');
  private readonly fadeEl = document.createElement('div');

  constructor(private readonly d: ActivitiesDeps) {
    this.ledger = PropertyLedger.fromJSON(readJson(this.store, K_PROPS));
    this.raceBook = RaceBook.fromJSON(readJson(this.store, K_RACES));
    this.stats = this.loadStats();
    this.lastHour = d.clock.hour;
    this.taxi = new TaxiGig({
      rand: Math.random,
      pickSpot: (from) => pavementBetween(from, 60, 220, Math.random),
      pickDestination: (from) => this.pickDestination(from),
    });
    this.delivery = new DeliveryGig({
      rand: Math.random,
      pickRestaurant: (from) => this.pickRestaurant(from),
      pickCustomer: (from) => pavementBetween(from, 100, 400, Math.random),
    });
    this.phone = new PhonePanel({
      model: () => this.model(),
      act: (a, id) => this.handle(a, id),
    });

    for (const [i, s] of FUEL_STATIONS.entries()) {
      this.group.add(buildPump(s.x + 6, s.z));
      this.fuelRings.set(i, s);
    }
    for (const [i, s] of REPAIR_SHOPS.entries()) {
      this.group.add(buildPump(s.x + 6, s.z, true));
      this.repairRings.set(i, s);
    }
    this.group.add(
      this.fuelRings.group,
      this.repairRings.group,
      this.propRings.group,
      this.raceRings.group,
      this.target.group,
      this.ghost,
    );
    d.scene.add(this.group);

    this.hudEl.id = 'act-hud';
    this.bannerEl.id = 'act-banner';
    this.bannerEl.hidden = true;
    this.fadeEl.id = 'act-fade';
    document.body.append(this.hudEl, this.bannerEl, this.fadeEl);
  }

  // -------------------------------------------------------------------------------------------
  // Per-frame
  // -------------------------------------------------------------------------------------------

  /** True while the engine of `v` must not respond to the throttle (dry tank or refuelling). */
  engineDead(v: VehicleLike): boolean {
    if (this.service?.car === v) return true;
    if (!FUEL_ENABLED || !isPowered(v.spec)) return false;
    return this.tankOf(v).empty;
  }

  update(dt: number, focus: THREE.Vector3): void {
    this.time += dt;
    const { session } = this.d;
    const car = session.mode === 'driving' ? session.current : null;
    const pos: Pt = { x: focus.x, z: focus.z };
    const blocked = this.d.missionActive() || this.travelBusy;

    this.trackDays();
    this.updateFuelAndDamage(dt, car, pos);
    this.updateService(dt, car);
    if (!blocked) {
      this.updateTaxi(dt, car, pos);
      this.updateDelivery(dt, pos);
      this.updateRace(dt, car, pos);
    } else if (this.run) this.endRun('mission');
    this.updateProperties(pos);
    this.updateMarkers(pos);
    this.updateHud(car);

    this.phoneTimer += dt;
    if (this.phoneTimer > 0.5) {
      this.phoneTimer = 0;
      this.phone.refresh();
    }
  }

  /** Reports a chaos reason from the game (crash, red light) so gigs can penalise it. */
  noteChaos(reason: string): void {
    if (reason === 'crash') this.taxi.noteCrash();
    else if (reason === 'red light') this.taxi.noteRedLight();
  }

  /** HUD prompt for the thing the player is standing at, or ''. */
  prompt(): string {
    if (this.service)
      return this.service.kind === 'fuel'
        ? '⛽ তেল ভরা হচ্ছে · Refuelling...'
        : '🔧 মেরামত হচ্ছে · Repairing...';
    const near = this.nearProperty();
    if (near && this.d.session.mode === 'onFoot') {
      const own = this.ledger.has(near.id);
      return own
        ? `2 · ফোন: ${near.name.bn}${this.ledger.canRestAt(near.id) ? ' (ঘুম · sleep)' : ''}`
        : `2 · ফোন: ${near.name.bn} কিনুন · ${near.name.en} ${rupees(near.price)}`;
    }
    const rs = this.raceStartHere();
    if (rs && !this.run) return `🏁 ${rs.name.bn} · ${rs.name.en}: start line`;
    return '';
  }

  /** Map blips for fuel, garages, race starts, properties and the current gig target. */
  blips(out: Blip[]): void {
    for (const s of FUEL_STATIONS) out.push({ x: s.x, z: s.z, color: '#59d96b', shape: 'square' });
    for (const s of REPAIR_SHOPS) out.push({ x: s.x, z: s.z, color: '#f0a030', shape: 'square' });
    for (const p of PROPERTIES)
      out.push({
        x: p.x,
        z: p.z,
        color: this.ledger.has(p.id) ? '#6bb8ff' : '#9fd0ff',
        shape: 'dot',
      });
    for (const r of RACES) {
      const s = r.points[0]!;
      out.push({ x: s.x, z: s.z, color: '#ffe066', shape: 'square' });
    }
    const t = this.activeTarget();
    if (t) out.push({ x: t.x, z: t.z, color: '#33e6ff', shape: 'diamond', edge: true });
  }

  // -------------------------------------------------------------------------------------------
  // Fuel, damage, services
  // -------------------------------------------------------------------------------------------

  private tankOf(v: VehicleLike): FuelTank {
    let t = this.tanks.get(v);
    if (!t) {
      t = new FuelTank(capacityOf(v.spec.id), 0.8);
      this.tanks.set(v, t);
    }
    return t;
  }

  private damageOf(v: VehicleLike): Damage {
    let t = this.damage.get(v);
    if (!t) {
      t = new Damage();
      this.damage.set(v, t);
    }
    return t;
  }

  /** Breakdown state of any vehicle (the tow service asks about the last one driven). */
  vehicleStatus(v: VehicleLike): { tankEmpty: boolean; damage: number } {
    return {
      tankEmpty: FUEL_ENABLED && isPowered(v.spec) && this.tankOf(v).empty,
      damage: v.spec.category === 'road' ? this.damageOf(v).value : 0,
    };
  }

  /** A garage service after a tow: refills a share of the tank and repairs some damage. */
  serviceVehicle(v: VehicleLike, refuelFraction: number, repairPoints: number): void {
    if (isPowered(v.spec)) {
      const t = this.tankOf(v);
      t.fill(t.capacity * refuelFraction);
    }
    if (v.spec.category === 'road') {
      const d = this.damageOf(v);
      d.value = Math.max(0, d.value - repairPoints);
    }
  }

  /** The fuel tank of the vehicle being driven (for tests and HUD), or null on foot/unpowered. */
  currentTank(): FuelTank | null {
    const c = this.d.session.mode === 'driving' ? this.d.session.current : null;
    return c && isPowered(c.spec) ? this.tankOf(c) : null;
  }

  /** Body damage of any vehicle (null if it has never been tracked); read by feel/feelHub.ts. */
  damageFor(v: VehicleLike): Damage | null {
    return this.damage.get(v) ?? null;
  }

  currentDamage(): Damage | null {
    const c = this.d.session.mode === 'driving' ? this.d.session.current : null;
    return c && c.spec.category === 'road' ? this.damageOf(c) : null;
  }

  private updateFuelAndDamage(dt: number, car: VehicleLike | null, pos: Pt): void {
    if (car !== this.lastCar) {
      this.lastCar = car;
      this.prevSpeed = 0;
      this.strandedFor = 0;
      this.warnedDry = false;
    }
    if (!car || car.spec.category !== 'road') return;
    const speed = Math.abs(car.physics.forwardSpeed());
    // A sudden drop in speed is a crash: dent the body.
    if (this.prevSpeed - speed > 7) this.damageOf(car).hit(this.prevSpeed - speed);
    this.prevSpeed = speed;

    if (FUEL_ENABLED && isPowered(car.spec)) {
      const tank = this.tankOf(car);
      if (!this.service) tank.burn(dt, car.speedKmh, car.physics.input.throttle);
      if (tank.empty && !this.service) {
        if (!this.warnedDry) {
          this.warnedDry = true;
          this.d.notify('তেল শেষ!', 'Out of fuel: coast to a green pump on the map', 'bad');
        }
        this.strandedFor += speed < 1 ? dt : 0;
        if (this.strandedFor > STRANDED_GIFT_AFTER) {
          tank.fill(4);
          this.strandedFor = 0;
          this.warnedDry = false;
          this.d.notify('দয়ালু পথচারী', 'A kind passer-by shares some petrol (4 L)', 'good');
        }
      } else if (tank.fraction < 0.15 && !this.warnedDry && !tank.empty) {
        this.warnedDry = true;
        this.d.notify('তেল কম', 'Fuel is low: look for a green pump marker', 'info');
      } else if (tank.fraction > 0.3) this.warnedDry = false;
    }
    if (this.service) return;
    if (car.speedKmh > 12) return;

    const fs = FUEL_ENABLED && isPowered(car.spec) ? siteAt(FUEL_STATIONS, pos.x, pos.z) : null;
    if (fs) {
      const tank = this.tankOf(car);
      if (tank.fraction < 0.9) {
        const litres = affordableLitres(tank, this.d.getMoney());
        if (litres < 0.5) {
          this.once(`broke-${fs.id}`, () =>
            this.d.notify(
              'টাকা নেই',
              `Not enough money for fuel (${rupees(fuelCost(1))}/L)`,
              'bad',
            ),
          );
        } else {
          this.service = {
            kind: 'fuel',
            car,
            t: 0,
            dur: Math.max(1, litres / REFUEL_LITRES_PER_SEC),
            litres,
            cost: fuelCost(litres),
            site: fs,
          };
        }
      }
    }
    const rs = siteAt(REPAIR_SHOPS, pos.x, pos.z);
    if (rs && !this.service) {
      const dmg = this.damageOf(car);
      const cost = dmg.repairCost();
      if (cost > 0) {
        if (this.d.getMoney() < cost)
          this.once(`broke-${rs.id}`, () =>
            this.d.notify('টাকা নেই', `Repairs cost ${rupees(cost)}`, 'bad'),
          );
        else
          this.service = {
            kind: 'repair',
            car,
            t: 0,
            dur: SERVICE_SECONDS_REPAIR,
            litres: 0,
            cost,
            site: rs,
          };
      }
    }
  }

  private updateService(dt: number, car: VehicleLike | null): void {
    const s = this.service;
    if (!s) return;
    if (car !== s.car) {
      this.service = null; // the player got out: nothing paid
      return;
    }
    s.t += dt;
    if (s.t < s.dur) return;
    this.service = null;
    if (!this.spend(s.cost)) return;
    if (s.kind === 'fuel') {
      const tank = this.tankOf(s.car);
      const got = tank.fill(s.litres);
      this.d.chime?.(true);
      this.d.notify(
        s.site.name.bn,
        `Refuelled ${got.toFixed(0)} L · −${rupees(s.cost)} (${Math.round(tank.fraction * 100)}%)`,
        'good',
      );
    } else {
      this.damageOf(s.car).repair();
      this.d.chime?.(true);
      this.d.notify(s.site.name.bn, `Repaired · −${rupees(s.cost)}`, 'good');
    }
  }

  private spend(n: number): boolean {
    if (this.d.getMoney() < n) return false;
    this.d.addMoney(-n);
    return true;
  }

  private once(key: string, fn: () => void): void {
    if (this.inRing.has(key)) return;
    this.inRing.add(key);
    fn();
  }

  // -------------------------------------------------------------------------------------------
  // Gigs
  // -------------------------------------------------------------------------------------------

  private inTaxi(car: VehicleLike | null): boolean {
    return !!car && TAXI_IDS.includes(car.spec.id);
  }

  private updateTaxi(dt: number, car: VehicleLike | null, pos: Pt): void {
    if (!this.taxi.onDuty) return;
    const events = this.taxi.update(dt, {
      ...pos,
      speedKmh: car?.speedKmh ?? 0,
      inTaxi: this.inTaxi(car),
    });
    for (const e of events) this.onTaxiEvent(e);
  }

  private onTaxiEvent(e: TaxiEvent): void {
    const n = this.d.notify;
    switch (e.type) {
      case 'hail':
        n(
          'যাত্রী ডাকছে!',
          `A passenger is hailing you (blue marker) · to ${e.passenger.dest.name.en}`,
          'info',
        );
        break;
      case 'pickup':
        n(
          `চলো ${e.passenger.dest.name.bn}`,
          `Take me to ${e.passenger.dest.name.en}: ${e.timeLimit} s`,
          'info',
        );
        break;
      case 'delivered':
        this.d.addMoney(e.total);
        this.d.chime?.(true);
        this.stats.taxiTrips++;
        this.stats.taxiEarnings += e.total;
        this.stats.bestStreak = Math.max(this.stats.bestStreak, e.streak);
        this.saveStats();
        n(
          'ভাড়া পাওয়া গেল!',
          `Fare ${rupees(e.fare)} + tip ${rupees(e.tip)}` +
            (e.streakBonus ? ` + streak ${rupees(e.streakBonus)}` : '') +
            ` = ${rupees(e.total)}`,
          'good',
        );
        break;
      case 'failed':
        this.d.chime?.(false);
        n(
          e.reason === 'late'
            ? 'দেরি হয়ে গেল'
            : e.reason === 'left-cab'
              ? 'যাত্রী নেমে গেল'
              : 'যাত্রী চলে গেল',
          e.reason === 'late'
            ? 'Too late: no fare, streak lost'
            : e.reason === 'left-cab'
              ? 'You left the cab: passenger gone'
              : 'The passenger found another cab',
          'bad',
        );
        break;
    }
  }

  private updateDelivery(dt: number, pos: Pt): void {
    if (!this.delivery.online) return;
    for (const e of this.delivery.update(dt, pos)) this.onDeliveryEvent(e);
  }

  private onDeliveryEvent(e: DeliveryEvent): void {
    const n = this.d.notify;
    const app = APP_NAME.en;
    switch (e.type) {
      case 'order':
        n(
          `${APP_NAME.bn}: নতুন অর্ডার`,
          `${app}: pick up ${e.order.restaurant.dish.en} at ${e.order.restaurant.name.en}`,
          'info',
        );
        break;
      case 'pickedUp':
        n('অর্ডার পেয়েছি, তাড়াতাড়ি!', `Deliver while it is hot: ${e.timeLimit} s`, 'info');
        break;
      case 'delivered':
        this.d.addMoney(e.total);
        this.d.chime?.(true);
        this.stats.deliveries++;
        this.stats.deliveryEarnings += e.total;
        this.saveStats();
        n(
          'ডেলিভারি সম্পন্ন!',
          `${rupees(e.pay)} + tip ${rupees(e.tip)} (food ${e.heat}% hot) = ${rupees(e.total)}`,
          'good',
        );
        break;
      case 'failed':
        n(
          e.reason === 'late' ? 'খাবার ঠান্ডা, দেরি!' : 'অর্ডার বাতিল',
          e.reason === 'late' ? 'Too late: the customer cancelled' : 'Order cancelled',
          'bad',
        );
        break;
    }
  }

  private pickDestination(from: Pt) {
    const found = this.d.discovered();
    const pool = ALL_SITES.filter((s) => {
      const d = dist(from, s);
      return (
        s.x * from.x > 0 &&
        d >= 150 &&
        d <= 500 &&
        (found.length === 0 || found.includes(s.id) || d < 320)
      );
    });
    const s = pool[Math.floor(Math.random() * pool.length)];
    if (!s) return null;
    const p = pavementNear(s.x, s.z);
    return { id: s.id, x: p.x, z: p.z, name: lname(s.id) };
  }

  private pickRestaurant(from: Pt) {
    const near = [...RESTAURANTS].sort((a, b) => dist(a, from) - dist(b, from));
    const pool = near.slice(0, 4).filter((r) => dist(r, from) > 20);
    return pool[Math.floor(Math.random() * pool.length)] ?? near[near.length - 1] ?? null;
  }

  private activeTarget(): Pt | null {
    if (this.run && this.run.phase !== 'finished') return this.run.nextPoint;
    return this.taxi.target() ?? this.delivery.target();
  }

  // -------------------------------------------------------------------------------------------
  // Races
  // -------------------------------------------------------------------------------------------

  private raceStartHere() {
    const car = this.d.session.mode === 'driving' ? this.d.session.current : null;
    if (!car || car.spec.category !== 'road') return null;
    const p = this.d.session.focus;
    return (
      RACES.find((r) => Math.hypot(r.points[0]!.x - p.x, r.points[0]!.z - p.z) <= START_RADIUS) ??
      null
    );
  }

  private updateRace(dt: number, car: VehicleLike | null, pos: Pt): void {
    this.raceCooldown = Math.max(0, this.raceCooldown - dt);
    const run = this.run;
    if (!run) {
      const busyGig = this.taxi.state === 'ride' || this.delivery.state === 'toDropoff';
      if (this.raceCooldown > 0 || this.d.busy() || busyGig) return;
      const r = this.raceStartHere();
      if (r && car && car.speedKmh < 35) {
        this.run = new RaceRun(r);
        const best = this.raceBook.best(r.id);
        this.d.notify(
          `${r.name.bn}: রেস শুরু`,
          `${r.name.en}: get ready!` + (best ? ' Ghost of your best run is on the road.' : ''),
          'info',
        );
      }
      return;
    }
    if (!car || car.spec.category !== 'road') return this.endRun('left');
    const heading = car.physics.heading();
    const before = run.phase;
    for (const e of run.update(dt, pos.x, pos.z, heading)) {
      if (e.type === 'checkpoint') {
        this.d.chime?.(true);
        this.d.notify(
          `চেকপয়েন্ট ${e.index}/${e.total}`,
          `Checkpoint ${e.index} of ${e.total}`,
          'info',
        );
      } else this.finishRace(run, e.time);
    }
    if (before === 'countdown' && run.phase === 'go')
      this.d.notify('যাও!', `GO! ${run.def.name.en}`, 'good');
    if (run.phase === 'finished') {
      this.run = null;
      this.raceCooldown = 8;
    }
  }

  private finishRace(run: RaceRun, time: number): void {
    const res = this.raceBook.finish(run.def, time, run.ghost.samples);
    writeJson(this.store, K_RACES, this.raceBook.toJSON());
    if (res.reward > 0) this.d.addMoney(res.reward);
    this.d.chime?.(res.medal > 0);
    const medal = MEDAL_NAME[res.medal];
    this.d.notify(
      `${run.def.name.bn}: ${medal.bn}`,
      `${run.def.name.en}: ${time.toFixed(1)} s · ${medal.en}` +
        (res.newBest ? ' · new best!' : '') +
        (res.reward ? ` · +${rupees(res.reward)}` : ''),
      res.medal > 0 ? 'good' : 'info',
    );
  }

  private endRun(why: 'left' | 'mission'): void {
    if (!this.run) return;
    this.run = null;
    this.raceCooldown = 6;
    this.d.notify(
      'রেস বাতিল',
      why === 'left' ? 'Race cancelled: you left the vehicle' : 'Race cancelled',
      'bad',
    );
  }

  // -------------------------------------------------------------------------------------------
  // Properties and days
  // -------------------------------------------------------------------------------------------

  /** A new game day starts when the clock wraps past midnight. */
  private trackDays(): void {
    const h = this.d.clock.hour;
    if (h < this.lastHour - 12) {
      this.ledger.accrue(1);
      if (this.ledger.ownedList().length) {
        this.saveLedger();
        this.d.notify(
          'ভাড়া জমেছে',
          `Rent is waiting: ${rupees(this.ledger.totalPending())}`,
          'info',
        );
      }
    }
    this.lastHour = h;
  }

  private nearProperty() {
    const p = this.d.session.focus;
    return PROPERTIES.find((q) => Math.hypot(q.x - p.x, q.z - p.z) <= 5) ?? null;
  }

  private updateProperties(pos: Pt): void {
    if (this.d.session.mode !== 'onFoot') return;
    for (const p of this.ledger.ownedList()) {
      const inside = dist(pos, p) <= 5;
      const key = `prop-${p.id}`;
      if (!inside) this.inRing.delete(key);
      else if (!this.inRing.has(key)) {
        this.inRing.add(key);
        const n = this.ledger.collect(p.id);
        if (n > 0) this.payRent(p.id, n);
      }
    }
  }

  private payRent(id: string, n: number): void {
    this.d.addMoney(n);
    this.saveLedger();
    this.d.chime?.(true);
    this.d.notify(propertyById(id)?.name.bn ?? 'ভাড়া', `Rent collected: +${rupees(n)}`, 'good');
  }

  private saveLedger(): void {
    writeJson(this.store, K_PROPS, this.ledger.toJSON());
  }

  private sleep(id: string): string {
    if (!this.ledger.canRestAt(id)) return 'You can only rest at a flat you own';
    const p = propertyById(id)!;
    if (dist(this.d.session.focus, p) > 6) return 'Go to the flat first (blue marker)';
    if (this.d.wantedStars() > 0) return 'Not while the police are after you';
    const r = sleepFrom(this.d.clock.hour);
    this.fade(() => {
      this.d.clock.set(WAKE_HOUR);
      this.d.onRest();
      this.d.notify('শুভ সকাল!', `Slept ${r.hours.toFixed(0)} h · progress saved`, 'good');
    });
    this.phone.close();
    return '';
  }

  // -------------------------------------------------------------------------------------------
  // Phone
  // -------------------------------------------------------------------------------------------

  private destinations(): TravelDestination[] {
    const found = new Set(this.d.discovered());
    const out: TravelDestination[] = [];
    for (const s of ALL_SITES)
      if (found.has(s.id))
        out.push({ id: `l:${s.id}`, kind: 'landmark', x: s.x, z: s.z, name: lname(s.id) });
    for (const m of METRO_STATIONS)
      out.push({
        id: `m:${m.id}`,
        kind: 'metro',
        x: m.x,
        z: m.z,
        name: { bn: m.bengali, en: `${m.english} Metro` },
      });
    return out;
  }

  private travelBlocked() {
    return travelBlock({
      missionActive: this.d.missionActive(),
      wantedStars: this.d.wantedStars(),
      inSacredPlace: this.d.sacred(),
      busy: this.d.busy() || !!this.run || this.travelBusy,
    });
  }

  private model(): PhoneModel {
    const p = this.d.session.focus;
    const car = this.d.session.mode === 'driving' ? this.d.session.current : null;
    const near = this.nearProperty();
    const taxi = this.taxi;
    const del = this.delivery;
    return {
      money: this.d.getMoney(),
      contacts: STORY_NPCS.filter((n) => SPEAKERS_WITH_CHAT.includes(n.speaker)).map((n) => ({
        id: n.id,
        name: { bn: n.bengali, en: n.english },
        role: n.role,
      })),
      tow: this.towHook?.model(),
      travel: {
        blocked: this.travelBlocked(),
        items: quote({ x: p.x, z: p.z }, this.destinations()).slice(0, 40),
      },
      gigs: [
        {
          id: 'taxi',
          title: { bn: 'ট্যাক্সি ভাড়া', en: 'Taxi fares' },
          on: taxi.onDuty,
          canToggle: taxi.onDuty || this.inTaxi(car),
          hint: {
            bn: 'ট্যাক্সি বা অ্যাম্বাসাডরে বসো',
            en: 'Sit in a taxi or Ambassador, then go on duty',
          },
          status:
            taxi.state === 'ride'
              ? `To ${taxi.passenger!.dest.name.en}: ${Math.ceil(taxi.timeLeft)} s left`
              : taxi.state === 'hailing'
                ? 'Passenger waiting at the blue marker'
                : 'On duty: waiting for a hail',
          stats: `Trips ${this.stats.taxiTrips} · earned ${rupees(this.stats.taxiEarnings)} · streak ${taxi.streak} (best ${this.stats.bestStreak})`,
        },
        {
          id: 'delivery',
          title: APP_NAME,
          on: del.online,
          canToggle: true,
          hint: {
            bn: 'যেকোনো যানে বা পায়ে হেঁটে',
            en: 'Any vehicle or on foot; bikes and bicycles are best',
          },
          status:
            del.state === 'toDropoff'
              ? `Deliver to the customer: ${Math.ceil(del.timeLeft)} s · food ${Math.round(del.heat)}% hot`
              : del.state === 'toPickup'
                ? `Collect ${del.order!.restaurant.dish.en} at ${del.order!.restaurant.name.en}`
                : 'Online: waiting for an order',
          stats: `Deliveries ${this.stats.deliveries} · earned ${rupees(this.stats.deliveryEarnings)}`,
        },
      ],
      races: RACES.map((r) => {
        const best = this.raceBook.best(r.id);
        const mt = medalTimes(r);
        return {
          id: r.id,
          name: r.name,
          best: best ? `best ${best.time.toFixed(1)} s` : `gold ≤ ${mt.gold.toFixed(0)} s`,
          medal: ['—', '🥉', '🥈', '🥇'][best?.medal ?? 0]!,
          length: raceLength(r),
        };
      }),
      props: PROPERTIES.map((q) => ({
        id: q.id,
        name: q.name,
        hood: q.hood,
        kind: q.kind,
        price: q.price,
        income: q.incomePerDay,
        owned: this.ledger.has(q.id),
        pending: this.ledger.pendingOf(q.id),
        near: near?.id === q.id,
        canRest: this.ledger.canRestAt(q.id),
      })),
    };
  }

  open(tab?: PhoneTab): void {
    document.exitPointerLock?.();
    this.phone.show(tab);
  }

  private handle(action: string, id?: string): string {
    switch (action) {
      case 'call':
        return this.call(id ?? '');
      case 'map':
        this.d.openMap();
        return '';
      case 'travel':
        return this.travel(id ?? '');
      case 'tow':
        return this.towHook?.call() ?? '';
      case 'taxi':
        return this.toggleTaxi();
      case 'delivery':
        return this.toggleDelivery();
      case 'raceMark': {
        const r = raceById(id ?? '');
        if (!r) return '';
        this.d.openMap();
        return '';
      }
      case 'buy':
        return this.buy(id ?? '');
      case 'collect': {
        const n = this.ledger.collect(id ?? '');
        if (n > 0) this.payRent(id!, n);
        return n > 0 ? `+${rupees(n)}` : 'Nothing to collect yet';
      }
      case 'sleep':
        return this.sleep(id ?? '');
    }
    return '';
  }

  private call(id: string): string {
    const npc = STORY_NPCS.find((n) => n.id === id);
    if (!npc) return '';
    this.d.notify(`📞 ${npc.bengali}`, `Calling ${npc.english}...`, 'info');
    this.phone.close();
    const said = this.d.say(`chat-${npc.speaker}`);
    return said ? '' : 'The line is busy, try again in a moment';
  }

  private toggleTaxi(): string {
    if (this.taxi.onDuty) {
      this.taxi.setDuty(false);
      return 'Off duty';
    }
    const car = this.d.session.mode === 'driving' ? this.d.session.current : null;
    if (!this.inTaxi(car)) return 'Sit in a taxi first';
    this.delivery.setOnline(false);
    this.taxi.setDuty(true);
    return 'On duty: a passenger will hail you soon';
  }

  private toggleDelivery(): string {
    if (this.delivery.online) {
      this.delivery.cancel();
      this.delivery.setOnline(false);
      return `${APP_NAME.en}: offline`;
    }
    this.taxi.setDuty(false);
    this.delivery.setOnline(true);
    return `${APP_NAME.en}: online. Orders will arrive soon`;
  }

  private buy(id: string): string {
    const def = propertyById(id);
    if (!def) return '';
    if (dist(this.d.session.focus, def) > 6) return 'Go to the marker to buy it';
    const r = this.ledger.buy(id, this.d.getMoney());
    if (!r.ok) return r.reason === 'funds' ? 'Not enough money' : 'Already yours';
    this.d.addMoney(-r.cost);
    this.saveLedger();
    this.d.chime?.(true);
    this.d.notify(
      def.name.bn,
      `Bought for ${rupees(r.cost)}: earns ${rupees(def.incomePerDay)}/day`,
      'good',
    );
    return `Bought ${def.name.en}!`;
  }

  /** Pay the fare, fade out, land on the pavement near the destination, fade in. */
  private travel(destId: string): string {
    const block = this.travelBlocked();
    if (block) return `${block.bn} · ${block.en}`;
    const [kind, key] = destId.split(':') as ['l' | 'm', string];
    let target: Pt | null = null;
    let name = '';
    let fare = 0;
    const from = this.d.session.focus;
    if (kind === 'm') {
      const m = METRO_STATIONS.find((s) => s.id === key);
      if (!m) return '';
      target = { x: m.x + (m.x > 0 ? -3.5 : 3.5), z: m.z + 3 };
      name = m.english;
      fare = fareFor(dist(from, m), 'metro');
    } else {
      const s = ALL_SITES.find((q) => q.id === key);
      if (!s || !this.d.discovered().includes(s.id)) return 'Not discovered yet';
      target = pavementNear(s.x, s.z);
      name = lname(s.id).en;
      fare = fareFor(dist(from, s), 'landmark');
    }
    if (!this.spend(fare)) return 'Not enough money';
    const dest = target;
    this.travelBusy = true;
    this.taxi.setDuty(false);
    this.phone.close();
    this.fade(() => {
      this.d.session.forceOnFoot({ x: dest.x, y: 1.2, z: dest.z });
      this.d.preload(dest.x, dest.z);
      this.travelBusy = false;
      this.d.notify('পৌঁছে গেছি', `Arrived near ${name} · −${rupees(fare)}`, 'good');
    });
    return '';
  }

  /** Fades to black, runs `mid`, fades back in. */
  private fade(mid: () => void): void {
    this.fadeEl.style.opacity = '1';
    window.setTimeout(() => {
      try {
        mid();
      } finally {
        window.setTimeout(() => (this.fadeEl.style.opacity = '0'), 250);
      }
    }, 380);
  }

  // -------------------------------------------------------------------------------------------
  // Markers and HUD
  // -------------------------------------------------------------------------------------------

  private updateMarkers(pos: Pt): void {
    PROPERTIES.forEach((p, i) => this.propRings.set(i, p, pos));
    RACES.forEach((r, i) => this.raceRings.set(i, this.run ? null : r.points[0]!, pos));
    FUEL_STATIONS.forEach((s, i) => this.fuelRings.set(i, s, pos));
    REPAIR_SHOPS.forEach((s, i) => this.repairRings.set(i, s, pos));
    const t = this.activeTarget();
    this.target.set(0, t);
    const after =
      this.run && this.run.phase !== 'finished'
        ? this.run.def.points[this.run.next + 1]
        : undefined;
    this.target.set(1, after ?? null);
    for (const b of [this.propRings, this.raceRings, this.target]) b.update(this.time);

    // Ghost of the best run.
    const run = this.run;
    const best = run ? this.raceBook.best(run.def.id) : undefined;
    const pose = run && best && run.phase === 'go' ? ghostAt(best.ghost, run.time) : null;
    this.ghost.visible = !!pose && !pose.done;
    if (pose) {
      const y = this.d.session.current?.position.y ?? 0.5;
      this.ghost.position.set(pose.x, y - 0.4, pose.z);
      this.ghost.rotation.y = pose.heading;
    }
  }

  private updateHud(car: VehicleLike | null): void {
    // Vehicle gauges
    let hud = '';
    if (car && car.spec.category === 'road') {
      if (FUEL_ENABLED && isPowered(car.spec)) {
        const f = this.tankOf(car).fraction;
        hud += `<div>⛽ ${Math.round(f * 100)}%</div><div class="bar ${f < 0.2 ? 'low' : ''}"><i style="width:${Math.round(f * 100)}%"></i></div>`;
      }
      const dmg = this.damageOf(car).value;
      if (dmg >= 1)
        hud += `<div>🔧 ${Math.round(100 - dmg)}%</div><div class="bar dmg"><i style="width:${Math.round(100 - dmg)}%"></i></div>`;
    }
    if (hud !== this.hudEl.dataset['v']) {
      this.hudEl.dataset['v'] = hud;
      this.hudEl.innerHTML = hud;
    }
    this.hudEl.hidden = !hud;

    // Banner: race > taxi > delivery
    let big = false;
    let html = '';
    const run = this.run;
    if (run) {
      if (run.phase === 'countdown') {
        big = true;
        html = `${Math.max(1, Math.ceil(run.countdown))}<small>${run.def.name.bn} · ${run.def.name.en}</small>`;
      } else {
        const cps = run.def.points.length - 1;
        html = `🏁 ${run.def.name.bn} · ${run.time.toFixed(1)} s<small>Checkpoint ${Math.min(run.next, cps)}/${cps}</small>`;
      }
    } else if (this.taxi.state === 'ride') {
      const p = this.taxi.passenger!;
      html = `🚕 ${p.dest.name.bn} · ${Math.ceil(this.taxi.timeLeft)} s<small>Drop at ${p.dest.name.en} · streak ${this.taxi.streak}</small>`;
    } else if (this.taxi.state === 'hailing') {
      html = `🚕 যাত্রী অপেক্ষায়<small>Passenger waiting at the blue marker</small>`;
    } else if (this.delivery.state === 'toDropoff') {
      html = `🍱 ${Math.ceil(this.delivery.timeLeft)} s · ${Math.round(this.delivery.heat)}% গরম<small>${APP_NAME.en}: deliver to the customer</small>`;
    } else if (this.delivery.state === 'toPickup') {
      const o = this.delivery.order!;
      html = `🍱 ${o.restaurant.name.bn}<small>${APP_NAME.en}: pick up ${o.restaurant.dish.en}</small>`;
    } else if (this.service) {
      const s = this.service;
      html = `${s.kind === 'fuel' ? '⛽' : '🔧'} ${Math.round((s.t / s.dur) * 100)}%<small>${s.site.name.bn} · ${s.site.name.en}</small>`;
    }
    if (this.note) html = this.note;
    this.bannerEl.hidden = !html;
    if (html !== this.bannerEl.dataset['v']) {
      this.bannerEl.dataset['v'] = html;
      this.bannerEl.innerHTML = html;
    }
    this.bannerEl.classList.toggle('big', big);
  }

  // -------------------------------------------------------------------------------------------
  // Stats persistence
  // -------------------------------------------------------------------------------------------

  private loadStats(): GigStats {
    const r = readJson(this.store, K_GIGS) as Partial<GigStats> | null;
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
    return {
      taxiTrips: n(r?.taxiTrips),
      taxiEarnings: n(r?.taxiEarnings),
      bestStreak: n(r?.bestStreak),
      deliveries: n(r?.deliveries),
      deliveryEarnings: n(r?.deliveryEarnings),
    };
  }

  private saveStats(): void {
    writeJson(this.store, K_GIGS, this.stats);
  }
}
