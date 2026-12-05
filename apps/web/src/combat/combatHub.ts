/**
 * CombatHub: owns health, melee, street fighters, wanted level ("cases"), arrest and the
 * BUSTED / WASTED flow, like game/cultureHub.ts owns culture. game.ts only constructs it, calls
 * `update(dt)` once per frame, `onChaos(...)` from its chaos hook, `onPoliceEnd(...)` when the
 * police chase ends, `updateHud(hud)` and `blips(list)`.
 *
 * Public API for other systems (cheats, missions, shops):
 *   health / maxHealth      current and max hit points (read only)
 *   heal(n) / damage(n)     change health (damage respects godMode)
 *   wantedStars             0..5 (read only)
 *   setWanted(n)            jump to n stars (0 clears); clearWanted()
 *   godMode                 get/set: no damage, cannot be busted or wasted
 *   frozen                  true while the BUSTED/WASTED banner is up (game blocks controls)
 *
 * Controls: Period / left click = punch combo (3 hits), Comma = kick, Shift+Period = heavy swing,
 * hold Semicolon = block, tap Quote = dodge-roll. Walk over a bamboo lathi to wield it; E at the
 * bail bondsman's ring pays off wanted stars.
 * Cartoon rules: no blood, no weapons; civilians flee and tumble, goons get dazed and run off,
 * officers shake it off. Places of worship stay calm: no fighting, no crimes, no arrests there.
 *
 * Mission events fired: 'player:busted' and 'player:wasted' (missions/events.ts); a running
 * mission that does not list them in failEvents is failed anyway so the runner stays consistent.
 */
import * as THREE from 'three';
import { FOOT_OFFSET } from '../characters/player';
import type { Input } from '../core/input';
import type { PlaySession } from '../core/playSession';
import type { PoliceChase } from '../game/police';
import { bustedEvent, wastedEvent } from '../missions/events';
import type { Pedestrians } from '../npc/pedestrians';
import type { Route } from '../npc/route';
import type { PhysicsWorld } from '../physics/physicsWorld';
import type { Blip } from '../ui/minimap';
import { groundHeightAt } from '../world/terrain';
import { ArrestMeter } from './arrest';
import { CombatUi } from './combatUi';
import { CombatProps } from './combatProps';
import { Fighters, type Fighter } from './fighters';
import { DODGE_COST, DODGE_SPEED, GuardState } from './guard';
import { LathiKit, lathiSpec } from './lathi';
import { Health } from './health';
import { MeleeState, inCone, type AttackRequest, type AttackSpec } from './melee';
import {
  HOSPITAL_ANCHORS,
  POLICE_ANCHORS,
  bustedFine,
  hospitalFee,
  nearestSite,
  resolveSite,
  type Site,
} from './respawn';
import { WantedLevel, crimeFromChaosReason, policeUnits } from './wanted';

export interface CombatDeps {
  session: PlaySession;
  input: Input;
  physics: PhysicsWorld;
  pedestrians: Pedestrians;
  stamina: { value: number; drain(n: number): void };
  police: PoliceChase;
  routes: Route[];
  getMoney(): number;
  addMoney(delta: number): void;
  notify(title: string, sub: string, kind: 'good' | 'bad' | 'info'): void;
  missions: { active: unknown; fire(event: string): void; fail(reason: string): void };
  /** Clock hour 0..24 (goons come out at night). */
  hour(): number;
  /** True inside a place of worship ring. */
  sacred(): boolean;
  /** Adds to the chaos meter (game's onChaos hook; already respects sacred sites). */
  addChaos(amount: number, reason: string): void;
  /** Neighbourhood reputation (-100..100) around a point (bail prices). */
  reputation?(x: number, z: number): number;
  /** Called on respawn so the game can cool chaos, etc. */
  onRespawn(): void;
  rng?: () => number;
}

/** The slice of the HUD the hub drives (ui/hud.ts). */
export interface CombatHud {
  setVitals(fraction: number, inCombat: boolean): void;
  setWanted(stars: number): void;
}

const ENCOUNTER_COUNT = 8;
const ENCOUNTER_COOLDOWN = 300;
/** Banner time before the respawn teleport happens (seconds). */
const FREEZE_SECONDS = 2.6;
const BANNER_SECONDS = 4.4;

interface Encounter {
  x: number;
  z: number;
  cooldown: number;
  live: Fighter[];
}

const isNight = (h: number) => h >= 19 || h < 5;

export class CombatHub {
  readonly group = new THREE.Group();
  readonly healthState = new Health();
  readonly wanted: WantedLevel;
  readonly melee = new MeleeState();
  /** Block and dodge (hold Semicolon / tap Quote). */
  readonly guard = new GuardState();
  /** The bamboo lathi in hand (picked up from spots around town). */
  readonly lathi = new LathiKit();
  /** Lathi pickups and the bail bondsman's storefront. */
  readonly props: CombatProps;
  private swingStick = false;
  /** Punch damage multiplier (the progression system raises it with the strength skill). */
  damageScale = 1;
  /** Progression hooks: a punch connected with a fighter / a fighter was knocked out. */
  hooks: {
    onPunch?: () => void;
    onFightWon?: () => void;
    /** Any of the player's blows connected with something (damage 8..22): camera shake, hit-stop. */
    onStrike?: (damage: number) => void;
  } = {};
  readonly fighters: Fighters;
  readonly policeSites: Site[];
  readonly hospitalSites: Site[];
  private readonly ui = new CombatUi();
  private readonly arrest = new ArrestMeter();
  private readonly rng: () => number;
  private readonly encounters: Encounter[] = [];
  private state: {
    kind: 'busted' | 'wasted';
    t: number;
    respawned: boolean;
    detail: string;
  } | null = null;
  private copCooldown = 0;
  private policeCooldown = 0;
  private noticeCooldown = 0;
  private savedControls = true;
  private warned = false;
  private hospitalCooldown = 0;

  constructor(private readonly deps: CombatDeps) {
    this.rng = deps.rng ?? Math.random;
    this.fighters = new Fighters(this.rng);
    this.group.add(this.fighters.group);
    this.wanted = new WantedLevel({ onChange: (now, prev) => this.onStars(now, prev) });
    this.policeSites = POLICE_ANCHORS.map((s) => resolveSite(s, deps.routes));
    this.hospitalSites = HOSPITAL_ANCHORS.map((s) => resolveSite(s, deps.routes));
    this.buildEncounters();
    this.props = new CombatProps({
      kit: this.lathi,
      getMoney: () => deps.getMoney(),
      addMoney: (d) => deps.addMoney(d),
      stars: () => this.wanted.stars,
      setStars: (n) => this.wanted.setStars(n),
      reputation: (x, z) => deps.reputation?.(x, z) ?? 0,
      notify: (t, sub, k) => deps.notify(t, sub, k),
    });
    this.group.add(this.props.group);
  }

  // ---- public API -------------------------------------------------------------------------

  get health(): number {
    return this.healthState.value;
  }
  get maxHealth(): number {
    return this.healthState.max;
  }
  heal(n: number): number {
    return this.healthState.heal(n);
  }
  damage(n: number): number {
    const d = this.healthState.damage(n);
    if (d > 0) this.ui.hurt();
    return d;
  }
  get wantedStars(): number {
    return this.wanted.stars;
  }
  setWanted(n: number): void {
    this.wanted.setStars(n);
  }
  clearWanted(): void {
    this.wanted.clear();
  }
  get godMode(): boolean {
    return this.healthState.godMode;
  }
  set godMode(on: boolean) {
    this.healthState.godMode = on;
  }
  /** True while the BUSTED / WASTED banner is up. */
  get frozen(): boolean {
    return this.state !== null;
  }

  /** Eating restores a little health (chai, sweets, street food). */
  onAte(): void {
    this.healthState.heal(8);
  }

  /** Called from game's chaos hook with its reasons ('pedestrian', 'crash', 'red light', ...). */
  onChaos(amount: number, reason: string): void {
    void amount;
    const crime = crimeFromChaosReason(reason);
    if (crime) this.wanted.crime(crime, { sacred: this.deps.sacred() });
    if (reason === 'crash' && this.deps.session.mode === 'driving') this.damage(5);
  }

  /** The existing police chase ended. Returns true if the hub fully handled it (busted). */
  onPoliceEnd(result: 'busted' | 'escaped'): boolean {
    this.policeCooldown = 12;
    if (result === 'busted') {
      if (this.wanted.stars === 0 && !this.deps.sacred()) this.wanted.setStars(1);
      this.begin('busted');
      return true;
    }
    this.wanted.clear();
    return false;
  }

  updateHud(hud: CombatHud): void {
    hud.setVitals(this.healthState.fraction, this.healthState.inCombat);
    hud.setWanted(this.wanted.stars);
  }

  /** Minimap blips: officers on foot while you have stars. */
  blips(out: Blip[]): void {
    if (this.wanted.stars === 0) return;
    for (const f of this.fighters.list)
      if (f.kind === 'cop')
        out.push({ x: f.x, z: f.z, color: '#ff3b3b', shape: 'square', edge: true });
  }

  /** After loading a save: back to full health, no stars, nobody fighting. */
  reset(): void {
    this.healthState.reset();
    this.wanted.clear();
    this.cleanupFighters();
    if (this.state) this.deps.session.controlsEnabled = this.savedControls;
    this.state = null;
    this.ui.hideBanner();
    this.melee.reset();
    this.guard.reset();
    this.lathi.drop();
    this.props.reset();
  }

  // ---- frame -------------------------------------------------------------------------------

  update(dt: number): void {
    const { session } = this.deps;
    const onFoot = session.mode === 'onFoot';
    const p = session.player.position;
    this.noticeCooldown -= dt;
    this.copCooldown -= dt;
    this.policeCooldown -= dt;
    this.hospitalCooldown -= dt;

    if (this.state) {
      this.updateRespawn(dt);
      this.updateFighters(dt, p, false);
      return;
    }

    this.healthState.update(dt);
    const sacred = this.deps.sacred();

    this.updateGuard(dt, onFoot && session.controlsEnabled);
    if (onFoot && session.controlsEnabled) this.readInput(sacred);
    session.player.model.setStick(this.lathi.held && !sacred);
    const landed = this.melee.update(dt);
    if (landed) {
      const spec = this.swingStick ? lathiSpec(landed) : landed;
      if (this.resolveHit(spec) && this.swingStick && this.lathi.use()) {
        this.deps.notify('লাঠি ভেঙে গেল!', 'The bamboo lathi cracked in two', 'info');
        this.ui.pop('কড়াক!');
      }
    }
    const pp = session.player.position;
    this.props.update(dt, pp.x, pp.z, onFoot, sacred);
    if (onFoot && session.controlsEnabled && this.deps.input.pressed('KeyE'))
      this.props.interact(pp.x, pp.z);

    this.updateFighters(dt, p, true);
    this.updateEncounters(dt, p, onFoot && !sacred);
    this.updatePolice(dt, sacred);
    this.updateHospital(dt, p, onFoot);

    if (this.healthState.dead && !this.healthState.godMode) this.begin('wasted');
  }

  // ---- melee -------------------------------------------------------------------------------

  private readInput(sacred: boolean): void {
    const { input, session } = this.deps;
    let req: AttackRequest | null = null;
    if (input.pressed('Period'))
      req = input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? 'heavy' : 'punch';
    else if (input.pressed('Comma')) req = 'kick';
    else if (input.pressed('Mouse0') && input.locked) req = 'punch';
    if (!req) return;
    if (sacred) {
      this.say('শান্ত থাকো', 'Keep the peace near a place of worship');
      return;
    }
    if (this.melee.busy || !this.guard.canAttack) return;
    const base = this.melee.start(req, this.deps.stamina.value);
    const spec = base && this.lathi.held && req !== 'kick' ? lathiSpec(base) : base;
    this.swingStick = !!base && spec !== base;
    if (!spec) {
      this.say('ক্লান্ত', 'Too tired to fight: grab some street food');
      return;
    }
    this.deps.stamina.drain(spec.stamina);
    this.aimAssist(spec);
    session.player.model.playAttack(spec.kind, this.swingStick);
  }

  /** Block (hold Semicolon) and dodge-roll (tap Quote). */
  private updateGuard(dt: number, active: boolean): void {
    const { input, session, stamina } = this.deps;
    const player = session.player;
    const drain = this.guard.update(dt, active && input.isDown('Semicolon'), stamina.value);
    if (drain > 0) stamina.drain(drain);
    if (active && input.pressed('Quote')) {
      if (this.guard.tryDodge(stamina.value)) {
        stamina.drain(DODGE_COST);
        const dir = player.horizontalSpeed > 0.5 ? player.heading : player.heading + Math.PI;
        player.startDash(Math.sin(dir), Math.cos(dir), DODGE_SPEED);
        this.melee.reset();
        this.ui.pop('সরে গেলাম!');
      } else if (this.guard.cooldownLeft <= 0) this.say('ক্লান্ত', 'Too tired to dodge');
    }
    player.model.setGuard(this.guard.blocking);
    player.model.setRoll(this.guard.dodgeProgress);
  }

  private say(title: string, sub: string): void {
    if (this.noticeCooldown > 0) return;
    this.noticeCooldown = 2.5;
    this.deps.notify(title, sub, 'info');
  }

  /** Turn towards the closest target within a short distance so swings connect. */
  private aimAssist(spec: AttackSpec): void {
    const { session, pedestrians } = this.deps;
    const p = session.player.position;
    let best: { x: number; z: number } | null = null;
    let bd = spec.range + 1.2;
    for (const f of this.fighters.list) {
      if (f.brain.defeated) continue;
      const d = f.distanceTo(p.x, p.z);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    const ped = pedestrians.nearest(p.x, p.z, bd);
    if (ped && !ped.claimed && ped.state !== 'knocked') {
      const r = ped.model.root.position;
      const d = Math.hypot(r.x - p.x, r.z - p.z);
      if (d < bd) {
        bd = d;
        best = { x: r.x, z: r.z };
      }
    }
    if (best) session.player.heading = Math.atan2(best.x - p.x, best.z - p.z);
  }

  /** The blow connects: hit everything in the cone (nearest first, at most 2, heavy 3). */
  private resolveHit(spec: AttackSpec): boolean {
    const { session, pedestrians } = this.deps;
    const p = session.player.position;
    const h = session.player.heading;
    const reach = spec.range + 0.3;
    type Target = { d: number; hit: () => void };
    const targets: Target[] = [];

    pedestrians.list.forEach((ped) => {
      if (ped.claimed || ped.state === 'knocked' || !ped.model.root.visible) return;
      const r = ped.model.root.position;
      if (!inCone(p.x, p.z, h, r.x, r.z, reach, spec.halfAngle)) return;
      targets.push({
        d: Math.hypot(r.x - p.x, r.z - p.z),
        hit: () => this.hitCivilian(ped, spec),
      });
    });
    for (const f of this.fighters.list) {
      if (f.brain.defeated || !inCone(p.x, p.z, h, f.x, f.z, reach, spec.halfAngle)) continue;
      targets.push({ d: f.distanceTo(p.x, p.z), hit: () => this.hitFighter(f, spec) });
    }
    targets.sort((a, b) => a.d - b.d);
    targets.slice(0, spec.kind === 'heavy' ? 3 : 2).forEach((t) => t.hit());
    if (targets.length) this.hooks.onStrike?.(spec.damage * this.damageScale);
    if (targets.length)
      this.ui.pop(spec.kind === 'kick' ? 'ধাম!' : spec.kind === 'heavy' ? 'ধপাস!' : 'ঠাস!');
    return targets.length > 0;
  }

  private hitCivilian(ped: import('../npc/pedestrians').Pedestrian, spec: AttackSpec): void {
    const { pedestrians, session } = this.deps;
    const p = session.player.position;
    const r = ped.model.root.position;
    const pos = { x: r.x, z: r.z };
    // A few bystanders are tough and swing back (max 2 at once).
    const fights = this.rng() < 0.15 && this.fighters.count('provoked') < 2;
    pedestrians.strike(ped, p.x, p.z, spec.knock, spec.knockdown);
    this.wanted.crime(spec.knockdown ? 'knockdown' : 'assault', { sacred: this.deps.sacred() });
    this.deps.addChaos(spec.knockdown ? 8 : 3, 'assault');
    if (fights) {
      pedestrians.claim(ped);
      this.fighters.spawn('provoked', pos.x, pos.z, ped);
      this.deps.notify('রেগে গেছে!', 'That one is not backing down: a street fight!', 'info');
    }
  }

  private hitFighter(f: Fighter, spec: AttackSpec): void {
    const p = this.deps.session.player.position;
    const out = f.brain.hit(spec.damage * this.damageScale);
    this.hooks.onPunch?.();
    f.push(p.x, p.z, spec.knock);
    if (f.kind === 'cop') {
      this.wanted.crime('hit-police', { sacred: this.deps.sacred() });
      this.deps.addChaos(6, 'assault');
    }
    if (out) {
      this.hooks.onFightWon?.();
      const loot = 30 + Math.floor(this.rng() * 50);
      this.deps.addMoney(loot);
      this.deps.notify('ধরাশায়ী!', `Knocked out. He drops ₹${loot} and runs off`, 'good');
    }
  }

  // ---- fighters & encounters ---------------------------------------------------------------

  private updateFighters(dt: number, p: THREE.Vector3, playerAlive: boolean): void {
    const { session, pedestrians } = this.deps;
    const onFoot = session.mode === 'onFoot';
    const target = { x: p.x, y: p.y, z: p.z };
    for (const f of [...this.fighters.list]) {
      const landed = f.update(
        dt,
        target,
        this.deps.physics,
        session.player.body,
        playerAlive && !this.deps.sacred(),
      );
      if (landed && onFoot && playerAlive) {
        const r = this.guard.incoming(f.brain.profile.damage);
        if (r.outcome === 'dodged') this.ui.pop('ফসকে গেল!');
        else if (r.outcome === 'blocked') {
          this.ui.pop('ঠেকালাম!');
          this.deps.stamina.drain(r.staminaCost);
        }
        if (r.damage > 0) this.damage(r.damage);
      }
      const far = f.distanceTo(p.x, p.z) > (f.kind === 'cop' ? 160 : 110);
      const boxedIn = f.stuck > (f.kind === 'cop' ? 3 : 6);
      if (f.brain.gone || far || boxedIn || (f.kind === 'cop' && this.wanted.stars === 0)) {
        this.fighters.remove(f);
        if (f.ped) {
          pedestrians.group.add(f.ped.model.root);
          pedestrians.release(f.ped);
        }
      }
    }
    for (const e of this.encounters) {
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (
        e.live.length &&
        e.live.every((f) => f.brain.defeated || !this.fighters.list.includes(f))
      ) {
        const won = e.live.some((f) => f.brain.defeated);
        e.live = [];
        e.cooldown = ENCOUNTER_COOLDOWN;
        if (won) {
          this.deps.addMoney(100);
          this.deps.notify('🥊 Street fight won', 'The lane cheers. +₹100', 'good');
        }
      }
    }
  }

  /** A handful of fixed alley/lane spots on the pavement where goons hang about at night. */
  private buildEncounters(): void {
    const routes = this.deps.routes.filter((r) => r.closed);
    const spots: { x: number; z: number }[] = [];
    for (let tries = 0; routes.length && tries < 300 && spots.length < ENCOUNTER_COUNT; tries++) {
      const r = routes[Math.floor(this.rng() * routes.length)]!;
      const c = r.at(this.rng() * r.length);
      const x = c.x + c.nx * (c.half + 1.2);
      const z = c.z + c.nz * (c.half + 1.2);
      if (Math.hypot(x - 62, z - 48) < 60) continue; // keep the start area peaceful
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 90)) continue;
      spots.push({ x, z });
    }
    for (const s of spots) this.encounters.push({ ...s, cooldown: 0, live: [] });
  }

  private updateEncounters(dt: number, p: THREE.Vector3, allowed: boolean): void {
    void dt;
    if (!allowed || !isNight(this.deps.hour())) return;
    for (const e of this.encounters) {
      if (e.live.length || e.cooldown > 0) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > 48 || d < 24) continue;
      const n = 2;
      for (let i = 0; i < n; i++) {
        const f = this.fighters.spawn(
          'goon',
          e.x + (i - 0.5) * 1.6,
          e.z + (this.rng() - 0.5) * 1.5,
        );
        f.encounter = this.encounters.indexOf(e);
        e.live.push(f);
      }
      this.say(
        'গুন্ডা!',
        'Local toughs are hanging about this lane. Fight them (. ,) or walk away',
      );
    }
  }

  // ---- police, arrest ----------------------------------------------------------------------

  private onStars(now: number, prev: number): void {
    if (now > prev)
      this.deps.notify(
        '★'.repeat(now) + '☆'.repeat(5 - now),
        now === 1 ? 'The police are after you!' : 'More police are coming!',
        'bad',
      );
    if (now === 0 && prev > 0) {
      if (this.deps.police.active) this.deps.police.calmDown();
      this.deps.notify('Case closed', 'The police have lost interest in you', 'good');
      this.warned = false;
    }
  }

  private updatePolice(dt: number, sacred: boolean): void {
    const { session, police } = this.deps;
    const stars = this.wanted.stars;
    // A chaos-triggered chase (game.ts) without stars means the city is already angry: 1 star.
    if (police.active && stars === 0 && !sacred && this.policeCooldown < 0) this.wanted.setStars(1);

    const p = session.player.position;
    const onFoot = session.mode === 'onFoot';
    const units = policeUnits(stars);

    // Cars: start a chase when you have stars and none is running.
    if (stars > 0 && !police.active && this.policeCooldown <= 0 && !sacred) {
      police.start(session.focus, Math.max(1, units.cars));
    }

    // Officers on foot appear a short way off, warn, then close in.
    let nearestFoot = Infinity;
    for (const f of this.fighters.list) {
      if (f.kind !== 'cop') continue;
      nearestFoot = Math.min(nearestFoot, f.distanceTo(p.x, p.z));
      if (sacred) f.brain.mode = 'idle';
    }
    if (
      onFoot &&
      !sacred &&
      stars > 0 &&
      this.copCooldown <= 0 &&
      this.fighters.count('cop') < units.foot
    ) {
      const spot = this.copSpawn(p);
      if (spot) {
        this.fighters.spawn('cop', spot.x, spot.z);
        this.copCooldown = 4;
        if (!this.warned) {
          this.warned = true;
          this.deps.notify(
            'থামো! / Stop right there!',
            'Police on foot: outrun them, or fight at your own risk',
            'bad',
          );
        }
      }
    }

    // Seen = a police unit is close enough to keep you in view.
    const seen = nearestFoot < 50 || (police.active && police.nearest < 70);
    this.wanted.update(dt, seen);

    const alive = !this.healthState.dead;
    const speed =
      session.mode === 'driving' && session.current
        ? Math.abs(session.current.physics.forwardSpeed())
        : session.player.horizontalSpeed;
    const busted = this.arrest.update(dt, {
      stars,
      footDist: nearestFoot,
      carDist: police.active ? police.nearest : Infinity,
      playerSpeed: speed,
      immune: sacred || this.healthState.godMode || !alive,
    });
    this.ui.arrest(this.arrest.progress);
    if (busted) this.begin('busted');
  }

  /** A pavement point about 30 m from the player (nearest match on any closed route). */
  private copSpawn(p: THREE.Vector3): { x: number; z: number } | null {
    let best: { x: number; z: number; err: number } | null = null;
    for (const r of this.deps.routes) {
      if (!r.closed) continue;
      for (let s = this.rng() * 12; s < r.length; s += 12) {
        const c = r.at(s);
        const err = Math.abs(Math.hypot(c.x - p.x, c.z - p.z) - 30);
        if (!best || err < best.err)
          best = { x: c.x + c.nx * (c.half + 1.2), z: c.z + c.nz * (c.half + 1.2), err };
      }
    }
    return best && best.err < 12 ? best : null;
  }

  private updateHospital(dt: number, p: THREE.Vector3, onFoot: boolean): void {
    if (!onFoot || this.healthState.fraction >= 1) return;
    const h = nearestSite(p, this.hospitalSites);
    if (Math.hypot(h.x - p.x, h.z - p.z) > 14) return;
    this.healthState.heal(8 * dt);
    if (this.hospitalCooldown <= 0) {
      this.hospitalCooldown = 20;
      this.deps.notify(h.bengali, `${h.english}: the nurses patch you up`, 'good');
    }
  }

  // ---- BUSTED / WASTED ---------------------------------------------------------------------

  private begin(kind: 'busted' | 'wasted'): void {
    if (this.state) return;
    const { session, missions, police } = this.deps;
    const fee =
      kind === 'busted' ? bustedFine(this.deps.getMoney()) : hospitalFee(this.deps.getMoney());
    this.state = {
      kind,
      t: 0,
      respawned: false,
      detail: `${kind === 'busted' ? 'Fine' : 'Hospital fee'}: ₹${fee}`,
    };
    this.arrest.reset();
    this.melee.reset();
    this.guard.reset();
    this.savedControls = session.controlsEnabled;
    session.controlsEnabled = false; // frozen while the banner is up
    missions.fire(kind === 'busted' ? bustedEvent() : wastedEvent());
    if (missions.active) missions.fail(kind === 'busted' ? 'Busted by the police' : 'Wasted');
    if (kind === 'wasted' && session.mode === 'driving') session.tryExit();
    if (kind === 'busted') police.stop();
    this.ui.arrest(0);
    if (kind === 'busted') this.ui.showBanner('busted', 'BUSTED', 'ধরা পড়েছো', this.state.detail);
    else this.ui.showBanner('wasted', 'WASTED', 'হেরে গেলে', this.state.detail);
  }

  private updateRespawn(dt: number): void {
    const s = this.state!;
    s.t += dt;
    const { session } = this.deps;
    if (s.kind === 'wasted' && !s.respawned) session.player.model.setFall(Math.min(1, s.t * 3));
    if (!s.respawned && s.t >= FREEZE_SECONDS) this.respawn(s);
    if (s.t >= BANNER_SECONDS) {
      this.ui.hideBanner();
      this.state = null;
      session.controlsEnabled = this.savedControls;
    }
  }

  private respawn(s: NonNullable<CombatHub['state']>): void {
    s.respawned = true;
    const { session, police } = this.deps;
    const from = session.focus;
    const money = this.deps.getMoney();
    const fee = s.kind === 'busted' ? bustedFine(money) : hospitalFee(money);
    const site = nearestSite(from, s.kind === 'busted' ? this.policeSites : this.hospitalSites);
    this.deps.addMoney(-fee);
    police.stop();
    session.extra = [];
    session.forceOnFoot({
      x: site.x,
      y: groundHeightAt(site.x, site.z) + FOOT_OFFSET + 0.4,
      z: site.z,
    });
    session.player.model.setFall(0);
    this.cleanupFighters();
    this.wanted.clear();
    this.healthState.reset();
    this.policeCooldown = 15;
    this.deps.onRespawn();
    this.ui.setBannerDetail(
      `${s.detail}. ${s.kind === 'busted' ? 'Released from' : 'Discharged from'} ${site.english}`,
    );
    this.deps.notify(
      site.bengali,
      s.kind === 'busted'
        ? `Released from ${site.english}. Stay out of trouble!`
        : `Patched up at ${site.english}`,
      s.kind === 'busted' ? 'bad' : 'info',
    );
  }

  /** Removes officers and fights (returning provoked pedestrians to the pavement). */
  private cleanupFighters(): void {
    for (const f of this.fighters.clear()) {
      if (f.ped) {
        this.deps.pedestrians.group.add(f.ped.model.root);
        this.deps.pedestrians.release(f.ped);
      }
    }
    for (const e of this.encounters) e.live = [];
  }
}
