/**
 * Glue for the "fun extras": cheat codes, the postcard offer after a photo, the Pandal Parikrama
 * Night event and the daily challenge. All rules live in their own pure modules; this file only
 * connects them to the game through a small `ExtrasHost`, plus the DOM chip and fireworks.
 */
import * as THREE from 'three';
import { PANDAL_SITES } from '../world/pandalSites';
import { SITES } from '../world/constants';
import { ALL_SITES, landmarkName } from '../world/landmarkSites';
import { Fireworks } from '../world/fireworks';
import { EventChip } from '../ui/eventChip';
import { PostcardOffer, downloadCanvas, renderPostcard } from '../ui/postcard';
import { CheatEngine, CheatTyper, loadCheatCount, saveCheatCount, type CheatApi } from './cheats';
import {
  PLACE_RADIUS,
  DailyChallengeState,
  dateKey,
  formatDuration,
  generateChallenge,
  loadDaily,
  saveDaily,
  type NamedPlace,
} from './dailyChallenge';
import { pickCaption, type Bilingual, type Caption } from './postcardCaption';
import { PujaNight, canStartPujaNight, formatClock, PUJA_NIGHT_SECONDS } from './pujaNight';

export interface ExtrasHost extends Omit<CheatApi, 'startPujaNight' | 'boost'> {
  scene: THREE.Object3D;
  toast(bengali: string, english: string, kind?: 'good' | 'bad' | 'info', ms?: number): void;
  chime(good: boolean): void;
  bell(): void;
  hour(): number;
  /** Player (or vehicle) ground position. */
  position(): { x: number; z: number };
  /** Menu, mini-game or a panel is open: nothing should react. */
  blocked(): boolean;
  photoActive(): boolean;
  guideVisible(): boolean;
  /** Bigger crowd near the pandals while the Puja night runs. */
  setCrowd(on: boolean): void;
  /** Applies one frame of the vehicle boost. */
  applyBoost(dt: number): void;
  /** Gives a held-back key press back to the game. */
  inject(code: string): void;
  /** Stops the game reacting to a key press this frame. */
  consume(code: string): void;
  storage: Storage | null;
}

/** Landmarks the daily challenge may pick (everything with a name and a position). */
export function placePool(): NamedPlace[] {
  return ALL_SITES.map((s) => ({ id: s.id, x: s.x, z: s.z, ...landmarkName(s.id) }));
}

const FIREWORK_COLOURS = [0xff7a3d, 0xffd24a, 0xff4d8d, 0x6ee7ff, 0x8aff8a, 0xc08bff];
const HOLD_MS = 500;

export class Extras {
  readonly cheats: CheatEngine;
  /** Cheats used on this browser (persisted). A counter only: achievements stay on. */
  cheatsUsed: number;
  readonly puja: PujaNight;
  daily!: DailyChallengeState;
  private readonly typer: CheatTyper;
  private readonly chip = new EventChip();
  private readonly offer = new PostcardOffer();
  private readonly fireworks = new Fireworks();
  private readonly pool = placePool();
  private readonly queue: Parameters<CheatEngine['run']>[0][] = [];
  private flushTimer = 0;
  private boostLeft = 0;
  private fireTimer = 0;
  private pujaTotal = 0;
  private lastShot: { frame: HTMLCanvasElement; caption: Caption } | null = null;
  private dailyKey = '';
  private dailySave = 0;
  private dateCheck = 0;
  private copied = false;

  constructor(private readonly host: ExtrasHost) {
    this.cheatsUsed = loadCheatCount(host.storage);
    this.puja = new PujaNight(PANDAL_SITES);
    host.scene.add(this.fireworks.points);

    const api: CheatApi = {
      addMoney: (n) => host.addMoney(n),
      heal: () => host.heal(),
      setHour: (h) => host.setHour(h),
      setWeather: (m) => host.setWeather(m),
      isMonsoon: () => host.isMonsoon(),
      spawnVehicle: (id) => host.spawnVehicle(id),
      teleportToTramStop: () => host.teleportToTramStop(),
      clearWanted: () => host.clearWanted(),
      setGodMode: (on) => host.setGodMode(on),
      setSuperJump: (on) => host.setSuperJump(on),
      setTimeScale: (s) => host.setTimeScale(s),
      setKiteFestival: () => host.setKiteFestival(),
      boost: (s) => (this.boostLeft = s),
      startPujaNight: () => this.startPuja(true),
    };
    this.cheats = new CheatEngine(api);
    this.typer = new CheatTyper({
      swallow: (code) => host.consume(code),
      replay: (codes) => codes.forEach((c) => host.inject(c)),
      matched: (def) => {
        window.clearTimeout(this.flushTimer);
        this.armedUntil = 0;
        this.queue.push(def);
      },
    });

    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('blur', () => this.typer.reset());
    this.offer.onClick = () => this.savePostcard();
    this.chip.onClick = () => void this.copyShare(true);
    this.setupDaily();
  }

  // ---- cheats -----------------------------------------------------------------------------

  /** Until when (ms, performance.now) typed letters count as a cheat code. */
  private armedUntil = 0;

  private onKey(e: KeyboardEvent): void {
    if (e.code === 'Escape') {
      this.armedUntil = 0;
      return this.typer.reset();
    }
    // Cheat mode: press ` (backtick) and then type a code. Outside it, gameplay keys are never
    // held back, so steering, braking and F to enter a vehicle keep their instant feel.
    if (e.code === 'Backquote' && !e.repeat) {
      this.armedUntil = performance.now() + 12000;
      this.typer.reset();
      this.host.toast('🎮 চিট মোড', 'Cheat mode: type a code (12 s)', 'info', 2200);
      return;
    }
    if (performance.now() > this.armedUntil) return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    const typing =
      !!t &&
      (t.tagName === 'INPUT' ||
        t.tagName === 'TEXTAREA' ||
        t.tagName === 'SELECT' ||
        t.isContentEditable);
    if (typing || this.host.blocked() || this.host.photoActive()) return this.typer.reset();
    if (this.typer.key(e.code)) {
      window.clearTimeout(this.flushTimer);
      if (this.typer.pending)
        this.flushTimer = window.setTimeout(() => this.typer.flush(), HOLD_MS);
    }
  }

  private runQueuedCheats(): void {
    while (this.queue.length) {
      const def = this.queue.shift()!;
      const msg = this.cheats.run(def);
      this.cheatsUsed++;
      saveCheatCount(this.host.storage, this.cheatsUsed);
      this.host.toast('🎮 ' + msg.bengali, msg.english, 'info', 2600);
      this.host.chime(true);
    }
  }

  // ---- postcard ---------------------------------------------------------------------------

  /** Call after a photo was captured. `frame` is the filtered picture without the border. */
  afterPhoto(
    frame: HTMLCanvasElement | null,
    where: { landmark: Bilingual | null; x: number; z: number },
  ): void {
    if (!frame) return;
    let pandal: Bilingual | null = null;
    if (!where.landmark) {
      const p = PANDAL_SITES.find((s) => Math.hypot(s.x - where.x, s.z - where.z) < 45);
      if (p) pandal = p.club;
    }
    const caption = pickCaption({ hour: this.host.hour(), landmark: where.landmark, pandal });
    this.lastShot = { frame, caption };
    this.offer.show();
  }

  savePostcard(): void {
    const shot = this.lastShot;
    if (!shot) return;
    const card = renderPostcard(shot.frame, shot.caption);
    const ok = downloadCanvas(card, `kolkata-postcard-${Date.now()}.png`);
    this.offer.hide();
    this.host.toast(
      ok ? '📮 পোস্টকার্ড সেভ হলো' : 'পোস্টকার্ড সেভ হয়নি',
      ok ? 'Postcard saved' : 'Could not save the postcard',
      ok ? 'good' : 'bad',
      2200,
    );
  }

  // ---- Puja night -------------------------------------------------------------------------

  private startPuja(fromCheat = false): void {
    if (this.puja.running) {
      this.host.toast('ইতিমধ্যে চলছে', 'Pandal Parikrama Night is already running', 'info', 1800);
      return;
    }
    if (fromCheat) {
      this.host.setHour(20);
      this.host.setWeather('clear');
    }
    if (!this.puja.start()) return;
    this.pujaTotal = 0;
    this.fireTimer = 0;
    this.host.setCrowd(true);
    this.host.bell();
    this.host.toast(
      '🪔 প্যান্ডেল পরিক্রমার রাত',
      `Pandal Parikrama Night: visit pandals in a loop, ${formatClock(PUJA_NIGHT_SECONDS)} on the clock`,
      'good',
      5000,
    );
  }

  private finishPuja(): void {
    const res = this.puja.finish();
    this.host.setCrowd(false);
    if (res.rupees > 0) this.host.addMoney(res.rupees);
    this.host.chime(res.visits > 0);
    this.host.toast(
      res.visits > 0 ? '🎆 পরিক্রমা শেষ!' : 'পরিক্রমা শেষ',
      res.visits > 0
        ? `Night over: ${res.visits} pandals, ${res.loops} loops · +₹${res.rupees}`
        : 'Night over: no pandals this time',
      res.visits > 0 ? 'good' : 'info',
      5500,
    );
    for (let i = 0; i < 4; i++) this.sky(this.host.position(), 40 + i * 8);
    this.puja.reset();
  }

  private skyAbove(x: number, z: number, y = 34): void {
    const c = FIREWORK_COLOURS[Math.floor(Math.random() * FIREWORK_COLOURS.length)]!;
    this.fireworks.burst(
      x + (Math.random() - 0.5) * 12,
      y + Math.random() * 10,
      z + (Math.random() - 0.5) * 12,
      c,
    );
  }

  private sky(p: { x: number; z: number }, dist: number): void {
    const a = Math.random() * Math.PI * 2;
    this.skyAbove(p.x + Math.cos(a) * dist, p.z + Math.sin(a) * dist);
  }

  private updatePuja(dt: number, pos: { x: number; z: number }): void {
    const puja = this.puja;
    if (!puja.running) return;
    if (puja.update(dt)) return this.finishPuja();
    const hit = puja.visitAt(pos.x, pos.z);
    if (hit) {
      this.pujaTotal += hit.points;
      this.host.bell();
      for (let i = 0; i < 3; i++) this.skyAbove(hit.site.x, hit.site.z);
      const club = PANDAL_SITES.find((s) => s.id === hit.site.id)?.club;
      this.host.toast(
        `🪔 ${club?.bengali ?? ''}`,
        `+${hit.points} pts${hit.multiplier > 1 ? ` (x${hit.multiplier})` : ''}${hit.loopCompleted ? ' · loop bonus!' : ''}`,
        'good',
        2400,
      );
    }
    // Ambient bursts above the pandals closest to the player.
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = 1.8 + Math.random() * 1.8;
      const near = [...PANDAL_SITES]
        .map((s) => ({ s, d: Math.hypot(s.x - pos.x, s.z - pos.z) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 260) this.skyAbove(near.s.x, near.s.z);
      else this.sky(pos, 60);
    }
  }

  // ---- daily challenge --------------------------------------------------------------------

  private setupDaily(): void {
    this.dailyKey = dateKey();
    this.daily = loadDaily(generateChallenge(this.dailyKey, this.pool), this.host.storage);
    this.copied = this.daily.done;
  }

  /** Feed every mission-system event string here (ate:*, delivered:*, minigame:*:win, ...). */
  onGameEvent(event: string): void {
    const was = this.daily.done;
    if (this.daily.onEvent(event)) this.afterDailyProgress(was);
  }

  private afterDailyProgress(wasDone: boolean): void {
    saveDaily(this.daily, this.host.storage);
    if (!wasDone && this.daily.done) {
      this.host.addMoney(500);
      this.host.chime(true);
      this.host.toast(
        '✓ দৈনিক চ্যালেঞ্জ সম্পূর্ণ',
        `Daily challenge done in ${formatDuration(this.daily.result ?? 0)} · +₹500 · result copied`,
        'good',
        4500,
      );
      void this.copyShare(false);
    } else if (!this.daily.done) {
      this.host.toast(
        'দৈনিক চ্যালেঞ্জ',
        `Daily ${this.daily.progress}/${this.daily.challenge.target}`,
        'info',
        1500,
      );
    }
  }

  private async copyShare(announce: boolean): Promise<void> {
    if (!this.daily.done) return;
    try {
      await navigator.clipboard.writeText(this.daily.shareText());
      this.copied = true;
      if (announce) this.host.toast('কপি হয়েছে', 'Result copied to the clipboard', 'good', 1600);
    } catch {
      if (announce)
        this.host.toast(this.daily.shareText(), 'Clipboard blocked: copy this', 'info', 5000);
    }
  }

  private updateDaily(dt: number, pos: { x: number; z: number }): void {
    const d = this.daily;
    d.update(dt);
    if (d.challenge.kind === 'landmarks' && !d.done) {
      const next = d.nextPlace;
      if (next && Math.hypot(next.x - pos.x, next.z - pos.z) < PLACE_RADIUS) {
        const was = d.done;
        if (d.onAtPlace(next.id)) this.afterDailyProgress(was);
      }
    }
    this.dailySave += dt;
    if (this.dailySave > 5 && d.changedSinceSave) {
      this.dailySave = 0;
      saveDaily(d, this.host.storage);
    }
    this.dateCheck += dt;
    if (this.dateCheck > 60) {
      this.dateCheck = 0;
      if (dateKey() !== this.dailyKey) this.setupDaily();
    }
  }

  // ---- frame ------------------------------------------------------------------------------

  update(dt: number, pressedE: boolean): void {
    const pos = this.host.position();
    this.runQueuedCheats();
    if (this.boostLeft > 0) {
      this.boostLeft -= dt;
      this.host.applyBoost(dt);
    }
    this.fireworks.update(dt);
    if (!this.host.photoActive() && this.offer.visible) this.offer.hide();
    if (pressedE && this.offer.visible) this.savePostcard();

    this.updatePuja(dt, pos);
    this.updateDaily(dt, pos);

    // One chip: Puja night > start prompt > daily challenge (when the guide card is not showing).
    const lowered = this.host.guideVisible();
    if (this.host.blocked() || this.host.photoActive()) return this.chip.hide();
    if (this.puja.running) {
      const t = this.puja.nearestTarget(pos.x, pos.z);
      const club = t ? PANDAL_SITES.find((s) => s.id === t.site.id)?.club : null;
      const lp = this.puja.loopProgress;
      this.chip.show(
        'puja',
        `🎆 প্যান্ডেল পরিক্রমা · ${formatClock(this.puja.timeLeft)}`,
        `Score ${this.puja.score} · loop ${lp.done}/${lp.total} · x${this.puja.currentMultiplier}`,
        t && club ? `Next: ${club.english} · ${Math.round(t.distance)} m` : '',
        { lowered },
      );
      return;
    }
    if (canStartPujaNight(this.host.hour(), pos, SITES.pandal)) {
      this.chip.show(
        'prompt',
        '🪔 প্যান্ডেল পরিক্রমার রাত',
        'E · Start Pandal Parikrama Night (4 min)',
        'Visit the pandals in a loop for bonus ₹',
        { lowered },
      );
      if (pressedE && !this.offer.visible) this.startPuja();
      return;
    }
    if (!lowered) this.showDaily();
    else this.chip.hide();
  }

  private showDaily(): void {
    const d = this.daily;
    const c = d.challenge;
    if (d.done) {
      this.chip.show(
        'done',
        `✓ দৈনিক · Daily ${c.date}`,
        `Done in ${formatDuration(d.result ?? 0)}`,
        this.copied ? 'Click to copy the result again' : 'Click to copy the result',
        { clickable: true },
      );
      return;
    }
    const next = d.nextPlace;
    const pos = this.host.position();
    const foot = [
      `${d.progress}/${c.target}`,
      d.started ? formatDuration(d.elapsed) : 'timer starts at your first step',
      next
        ? `next: ${next.english} · ${Math.round(Math.hypot(next.x - pos.x, next.z - pos.z))} m`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
    this.chip.show('daily', '📅 দৈনিক চ্যালেঞ্জ · Daily', `${c.bengali}\n${c.english}`, foot);
  }

  dispose(): void {
    this.fireworks.dispose();
  }
}
