/**
 * StyleHub: people and style in one place (round 3). game.ts builds it, feeds it key presses with
 * `handleInput(input)` once a frame before the other key handlers, calls `update(dt)`, and uses
 * `prompt()` and `reactionFor()`:
 *   CR01 emote wheel (Digit8 then 1-4) with pedestrians waving or doing namaste back
 *   CR02 sitting (Digit9) at benches, ghat steps and tea-stall stools, with a cha boost
 *   CR03 two tailor shops (ring marker, E) selling outfits that change the player's Look
 *   CR04 hawkers who call out their wares and street performers with an audience and a tune
 *   CR05 re-dressing the crowd as the day goes on (people/../characters/lookPicker.ts)
 *   CR06 `reactionFor()`: a greeting context from your outfit, reputation and fame
 */
import * as THREE from 'three';
import { CharacterModel, type Look } from '../characters/characterModel';
import { crowdBand, isSchoolDay, pickLook } from '../characters/lookPicker';
import type { Player } from '../characters/player';
import type { Input } from '../core/input';
import type { Pedestrians } from '../npc/pedestrians';
import { TailorPanel } from '../ui/tailorPanel';
import { BENGALI_FONT } from '../ui/fonts';
import { EMOTE_SECONDS, WHEEL_EMOTES, emoteForKey, pickReactors, type EmoteName } from './emotes';
import { EVERYDAY_ID, OUTFIT_BY_ID, OutfitBook, type OutfitLook } from './outfits';
import { reactionContext } from './reactions';
import { CHAI_PRICE, ChaiBoost, buildSitSpots, nearestSpot, type SitSpot } from './sitSpots';
import {
  BUSK_RANGE,
  HAWKERS,
  PERFORMERS,
  TAILOR_ANCHORS,
  TIP_AMOUNT,
  TIP_COOLDOWN,
  TIP_RANGE,
  audienceSeats,
  audienceSize,
  hawkContext,
  isActive,
  nextCallDelay,
  performerSlots,
  snapToStalls,
  type HawkerSpot,
  type PerformerSpot,
  type Pos,
} from './streetShows';
import { BUSK_PHRASE_SECONDS, type BuskKind } from '../audio/busk';

export interface StyleDeps {
  player(): Player;
  pedestrians: Pedestrians;
  stalls: readonly { x: number; z: number; type: number }[];
  onFoot(): boolean;
  hour(): number;
  dayOfYear(): number;
  zoneAt(x: number, z: number): string;
  reputation(x: number, z: number): number;
  wanted(): number;
  missions(): number;
  money(): number;
  spend(n: number): boolean;
  /** A tip was given: a small reputation gain. */
  onTip(): void;
  heal(n: number): void;
  restoreStamina(n: number): void;
  say(ctx: string, anchor?: { id: string; position: () => THREE.Vector3 | null }): boolean;
  notify(bn: string, en: string, kind: 'good' | 'bad' | 'info'): void;
  chime(good: boolean): void;
  busk(kind: BuskKind, distance: number): void;
  calm(): boolean;
  groundY(x: number, z: number): number;
  /** Close the pointer lock so a panel can be clicked. */
  releasePointer(): void;
  rng?: () => number;
}

const MOVE_KEYS = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
];
const SHOW_RANGE = 130;
const DETAIL_RANGE = 34;
const REDRESS_PER_FRAME = 6;
const REDRESS_NEAR = 40;

interface HawkerEntry {
  spec: HawkerSpot;
  pos: Pos;
  root: THREE.Group;
  model: CharacterModel;
  timer: number;
}
interface PerformerEntry {
  spec: PerformerSpot;
  pos: Pos;
  root: THREE.Group;
  players: CharacterModel[];
  audience: CharacterModel[];
  buskTimer: number;
  tipCooldown: number;
}
interface TailorEntry {
  pos: Pos;
  ring: THREE.Mesh;
  root: THREE.Group;
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const seededRng = (seed: number) => {
  let a = seed || 1;
  return () => (a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296;
};

const PERFORMER_LOOKS: Record<string, Partial<Look>[]> = {
  dhak: [
    { style: 'dhuti', top: 0xb5483a, accent: 0xd9a441, hair: 'short', beard: true },
    { style: 'kurta', top: 0xf1ecdc, bottom: 0xf0ebdd, hair: 'bald' },
  ],
  baul: [
    {
      style: 'kurta',
      top: 0xe65100,
      bottom: 0xe65100,
      accent: 0xf4efe0,
      hair: 'long',
      hairColor: 0x3a2a1c,
      beard: true,
    },
  ],
  mime: [{ style: 'shirt', top: 0xf4f4f0, bottom: 0x15151c, hair: 'cap', beard: false }],
};
const PERFORMER_EMOTE: Record<string, EmoteName> = { dhak: 'drum', baul: 'sing', mime: 'mime' };

export class StyleHub {
  readonly group = new THREE.Group();
  readonly outfits: OutfitBook;
  readonly tailorPanel: TailorPanel;
  private readonly rng: () => number;
  private readonly spots: SitSpot[];
  private readonly hawkers: HawkerEntry[] = [];
  private readonly performers: PerformerEntry[] = [];
  private readonly tailors: TailorEntry[] = [];
  private readonly boost = new ChaiBoost();
  private seat: SitSpot | null = null;
  private sipTimer = 0;
  private time = 0;
  private wheel: HTMLDivElement;
  private wheelOpen = false;
  private baseLook: OutfitLook;
  private readonly pending: { t: number; id: string; emote: EmoteName }[] = [];
  private lastBand = -1;
  private bandDressed: number[] = [];
  private cursor = 0;

  constructor(private readonly d: StyleDeps) {
    this.rng = d.rng ?? Math.random;
    this.group.name = 'style-hub';
    this.outfits = new OutfitBook();
    const m = d.player().model.look;
    this.baseLook = { style: m.style, top: m.top, bottom: m.bottom, accent: m.accent };
    this.spots = buildSitSpots(d.stalls);
    this.tailorPanel = new TailorPanel({
      money: () => d.money(),
      rows: () => this.outfits.rows(this.repHere()),
      act: (id) => this.tailorAct(id),
    });
    this.wheel = this.buildWheel();
    this.buildSpots();
    this.applyOutfit(this.outfits.equipped);
  }

  /** True while the tailor's panel is up (game.ts keeps the pause menu from appearing over it). */
  get panelOpen(): boolean {
    return this.tailorPanel.isOpen;
  }

  get sitting(): boolean {
    return this.seat !== null;
  }

  // ---- input ----------------------------------------------------------------------------------

  /** Call once a frame before the other key handlers; consumes the wheel's number keys. */
  handleInput(input: Input): void {
    if (!this.d.onFoot()) {
      this.closeWheel();
      if (this.seat) this.stand();
      return;
    }
    if (input.pressed('Digit8') && !this.tailorPanel.isOpen) this.toggleWheel();
    if (this.wheelOpen) {
      for (let n = 1; n <= 4; n++) {
        const code = `Digit${n}`;
        if (!input.pressed(code)) continue;
        input.consume(code);
        const e = emoteForKey(n);
        if (e) this.playEmote(e.id);
        this.closeWheel();
      }
      if (input.pressed('Escape')) this.closeWheel();
    }
    if (input.pressed('Digit9') && !this.tailorPanel.isOpen) this.toggleSit();
    if (input.pressed('KeyE') && !this.tailorPanel.isOpen) this.interact();
    if (this.seat && MOVE_KEYS.some((k) => input.isDown(k))) this.stand();
  }

  // ---- CR01 emotes ----------------------------------------------------------------------------

  private buildWheel(): HTMLDivElement {
    const el = document.createElement('div');
    el.id = 'emote-wheel';
    el.hidden = true;
    el.style.cssText = `position:fixed;left:50%;bottom:120px;transform:translateX(-50%);display:flex;gap:8px;padding:10px 12px;border-radius:14px;background:rgba(15,19,30,.88);border:1px solid rgba(255,255,255,.18);color:#f4f1e8;font-family:${BENGALI_FONT};font-size:13px;z-index:40`;
    WHEEL_EMOTES.forEach((e, i) => {
      const b = document.createElement('button');
      b.style.cssText =
        'padding:8px 12px;border:0;border-radius:10px;background:#2a3350;color:#f4f1e8;cursor:pointer;font-family:inherit;line-height:1.3';
      const key = document.createElement('b');
      key.style.color = '#f7c600';
      key.textContent = `${i + 1} `;
      b.append(key, document.createTextNode(`${e.bn} · ${e.en}`));
      b.addEventListener('click', () => {
        this.playEmote(e.id);
        this.closeWheel();
      });
      el.append(b);
    });
    document.body.appendChild(el);
    return el;
  }

  private toggleWheel(): void {
    if (this.wheelOpen) return this.closeWheel();
    this.wheelOpen = true;
    this.wheel.hidden = false;
  }

  private closeWheel(): void {
    this.wheelOpen = false;
    this.wheel.hidden = true;
  }

  /** The player does an emote and a few people nearby answer it. */
  playEmote(name: EmoteName): void {
    const p = this.d.player();
    if (this.seat) this.stand();
    p.model.playEmote(name);
    const pos = p.position;
    const near = this.d.pedestrians.list
      .filter((q) => q.model.root.visible && q.state !== 'knocked' && q.state !== 'cross')
      .map((q) => ({
        id: q.id,
        distance: Math.hypot(q.model.root.position.x - pos.x, q.model.root.position.z - pos.z),
        busy: !!q.fleeTimer || !!q.claimed,
      }));
    pickReactors(name, near, this.rng).forEach((r, i) =>
      this.pending.push({ t: 0.5 + i * 0.35, id: r.id, emote: r.emote }),
    );
  }

  private updateReactions(dt: number): void {
    if (!this.pending.length) return;
    const pos = this.d.player().position;
    for (const r of this.pending) r.t -= dt;
    for (const r of this.pending.filter((x) => x.t <= 0)) {
      const ped = this.d.pedestrians.list.find((q) => q.id === r.id);
      if (ped && ped.state !== 'knocked') {
        this.d.pedestrians.chatWith(ped, pos.x, pos.z, EMOTE_SECONDS[r.emote] + 1);
        ped.model.setDetail(true);
        ped.model.playEmote(r.emote);
      }
    }
    for (let i = this.pending.length - 1; i >= 0; i--)
      if (this.pending[i]!.t <= 0) this.pending.splice(i, 1);
  }

  // ---- CR02 sitting ---------------------------------------------------------------------------

  private toggleSit(): void {
    if (this.seat) return this.stand();
    const p = this.d.player();
    const pos = p.position;
    const spot = nearestSpot(this.spots, pos.x, pos.z, 3.5);
    if (!spot) {
      this.d.notify(
        'বসার জায়গা নেই',
        'Nothing to sit on here: try a chai stall, a ghat or a park bench',
        'info',
      );
      return;
    }
    this.seat = spot;
    p.teleport({ x: spot.x, y: pos.y, z: spot.z });
    p.heading = spot.yaw;
    p.model.stopEmote();
    p.model.setPose('sit');
    this.d.notify(
      'বসে পড়লে',
      spot.chai ? `Press E for a cha (₹${CHAI_PRICE}); move to stand up` : 'Move to stand up',
      'info',
    );
  }

  private stand(): void {
    this.seat = null;
    this.boost.stop();
    this.d.player().model.setPose(null);
    this.d.player().model.stopEmote();
  }

  private updateSeat(dt: number): void {
    if (!this.seat) return;
    const p = this.d.player();
    if (p.horizontalSpeed > 1.2) return this.stand();
    if (this.boost.active) {
      const r = this.boost.tick(dt);
      this.d.restoreStamina(r.stamina);
      this.d.heal(r.health);
      this.sipTimer -= dt;
      if (this.sipTimer <= 0) {
        p.model.playEmote('sip');
        this.sipTimer = 3.2;
      }
    }
  }

  // ---- E key: tailor, tip, cha ----------------------------------------------------------------

  private tailorNear(): TailorEntry | null {
    const pos = this.d.player().position;
    return (
      this.tailors.find((t) => Math.hypot(t.pos.x - pos.x, t.pos.z + 2.4 - pos.z) < 2.6) ?? null
    );
  }

  private performerNear(): PerformerEntry | null {
    const pos = this.d.player().position;
    const hour = this.d.hour();
    let best: PerformerEntry | null = null;
    let bd = TIP_RANGE;
    for (const e of this.performers) {
      if (!isActive(e.spec, hour)) continue;
      const dist = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      if (dist < bd) {
        bd = dist;
        best = e;
      }
    }
    return best;
  }

  /** E: the tailor's ring, a tip for a performer, or a cha while seated at a stall. */
  interact(): void {
    if (this.seat) {
      if (!this.seat.chai || this.boost.active) return;
      if (this.d.spend(CHAI_PRICE)) {
        this.boost.start();
        this.sipTimer = 0;
        this.d.chime(true);
        this.d.notify('ভাঁড়ের চা', `−₹${CHAI_PRICE} · stamina and health tick up`, 'good');
      } else this.d.notify('টাকা নেই', 'Not enough money for a cha', 'bad');
      return;
    }
    if (this.tailorNear()) {
      this.d.releasePointer();
      this.tailorPanel.show();
      return;
    }
    const perf = this.performerNear();
    if (perf && perf.tipCooldown <= 0) {
      if (!this.d.spend(TIP_AMOUNT)) {
        this.d.notify('টাকা নেই', 'Not enough money to tip', 'bad');
        return;
      }
      perf.tipCooldown = TIP_COOLDOWN;
      this.d.onTip();
      this.d.chime(true);
      this.d.notify(
        'বকশিশ!',
        `${perf.spec.en}: −₹${TIP_AMOUNT} · locals notice your kindness`,
        'good',
      );
    }
  }

  /** The hint line for the HUD, or '' when nothing is in reach. */
  prompt(): string {
    if (!this.d.onFoot()) return '';
    if (this.seat)
      return this.seat.chai
        ? this.boost.active
          ? 'Enjoying the cha · move to stand up'
          : `E · চা খাও (Cha ₹${CHAI_PRICE}) · move to stand up`
        : 'Move to stand up';
    if (this.tailorNear()) return 'E · দর্জি (Tailor) · outfits';
    const perf = this.performerNear();
    if (perf)
      return perf.tipCooldown > 0
        ? `${perf.spec.bn} · ${perf.spec.en}`
        : `E · বকশিশ দাও (Tip ₹${TIP_AMOUNT}) · ${perf.spec.en}`;
    const pos = this.d.player().position;
    if (nearestSpot(this.spots, pos.x, pos.z, 3.5)) return '9 · বসো (Sit down)';
    return '';
  }

  // ---- CR03 outfits ---------------------------------------------------------------------------

  private repHere(): number {
    const p = this.d.player().position;
    return this.d.reputation(p.x, p.z);
  }

  private tailorAct(id: string): string {
    if (!this.outfits.has(id)) {
      const r = this.outfits.buy(
        id,
        { money: () => this.d.money(), spend: (n) => this.d.spend(n) },
        this.repHere(),
      );
      if (!r.ok)
        return r.reason === 'no-money'
          ? 'Not enough money for that one.'
          : 'The tailor cannot find that outfit.';
      this.d.chime(true);
      this.outfits.equip(id);
      this.applyOutfit(id);
      return `Bought for ₹${r.cost} and put on.`;
    }
    this.outfits.equip(id);
    this.applyOutfit(id);
    this.d.chime(true);
    return id === EVERYDAY_ID ? 'Back in your everyday clothes.' : 'Changed.';
  }

  /** Dresses the player in an outfit (the free everyday clothes restore the protagonist's own). */
  applyOutfit(id: string): void {
    const o = OUTFIT_BY_ID[id];
    this.d.player().model.applyLook(o ? o.look : this.baseLook);
  }

  /** The player was re-dressed (protagonist switch): remember the new base and keep the outfit. */
  onDressed(look: Partial<Look>): void {
    const m = this.d.player().model.look;
    this.baseLook = {
      style: look.style ?? m.style,
      top: look.top ?? m.top,
      bottom: look.bottom ?? m.bottom,
      accent: look.accent ?? m.accent,
    };
    this.applyOutfit(this.outfits.equipped);
  }

  // ---- CR06 reactions -------------------------------------------------------------------------

  /** A `react-*` greeting context for how people see you now, or null for the plain greeting. */
  reactionFor(): string | null {
    return reactionContext(
      {
        outfit: this.outfits.equipped,
        reputation: this.repHere(),
        missions: this.d.missions(),
        wanted: this.d.wanted(),
      },
      this.rng,
    );
  }

  // ---- CR04 world spots -----------------------------------------------------------------------

  private placeModel(m: CharacterModel, x: number, z: number, yaw: number): void {
    m.root.position.set(x, this.d.groundY(x, z), z);
    m.root.rotation.y = yaw;
  }

  private buildSpots(): void {
    const anchors = [
      ...HAWKERS.map((h) => h.anchor),
      ...PERFORMERS.map((p) => p.anchor),
      ...TAILOR_ANCHORS,
    ];
    const snapped = snapToStalls(anchors, this.d.stalls);
    let k = 0;
    for (const spec of HAWKERS) {
      const pos = snapped[k++]!;
      const rng = seededRng(hash(spec.id));
      const model = CharacterModel.random(rng, { hour: 12 });
      model.setPose(null);
      const root = new THREE.Group();
      root.add(model.root, this.hawkerWares(spec));
      root.position.set(pos.x, this.d.groundY(pos.x, pos.z), pos.z);
      model.root.position.set(0, 0, 0);
      this.group.add(root);
      this.hawkers.push({ spec, pos, root, model, timer: 2 + rng() * 8 });
    }
    for (const spec of PERFORMERS) {
      const pos = snapped[k++]!;
      const root = new THREE.Group();
      this.group.add(root);
      const slots = performerSlots(pos, spec.members);
      const looks = PERFORMER_LOOKS[spec.kind]!;
      const players = slots.map((s, i) => {
        const base = pickLook(seededRng(hash(spec.id + i)), 12).look;
        const m = new CharacterModel(0, 0, 0, { ...base, ...looks[i % looks.length]! });
        m.playEmote(PERFORMER_EMOTE[spec.kind]!);
        this.placeModel(m, s.x, s.z, 0);
        root.add(m.root);
        return m;
      });
      const arng = seededRng(hash(spec.id + 'a'));
      const seats = audienceSeats(pos, audienceSize(arng), 0, arng);
      const audience = seats.map((s, i) => {
        const m = CharacterModel.random(seededRng(hash(spec.id + 'x' + i)), { hour: 16 });
        this.placeModel(m, s.x, s.z, s.yaw);
        root.add(m.root);
        return m;
      });
      this.performers.push({ spec, pos, root, players, audience, buskTimer: 0, tipCooldown: 0 });
    }
    for (let i = 0; i < TAILOR_ANCHORS.length; i++) {
      const s = snapped[k++]!;
      this.tailors.push(this.buildTailor({ x: s.x + 3.4, z: s.z }));
    }
  }

  private hawkerWares(spec: HawkerSpot): THREE.Group {
    const g = new THREE.Group();
    const mat = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.5), mat(0x6b4a2b));
    tray.position.set(0, 0.95, 0.55);
    g.add(tray);
    const colors: Record<string, number[]> = {
      flowers: [0xff9f1c, 0xf72585, 0xffd60a],
      toys: [0xe63946, 0x2a9d8f, 0xf4d35e],
      cha: [0x8d99ae, 0xc9a66b, 0x8d99ae],
      dab: [0x6a994e, 0x7bb35e, 0x6a994e],
      badam: [0xc9a66b, 0xb08a4a, 0xc9a66b],
      gamchha: [0x457b9d, 0xe63946, 0xf1ecdc],
    };
    (colors[spec.kind] ?? colors.flowers!).forEach((c, i) => {
      const balloon = spec.kind === 'toys';
      const item = new THREE.Mesh(
        balloon
          ? new THREE.SphereGeometry(0.17, 8, 6)
          : spec.kind === 'cha'
            ? new THREE.CylinderGeometry(0.1, 0.1, 0.4, 8)
            : new THREE.SphereGeometry(0.13, 8, 6),
        mat(c),
      );
      item.position.set(
        -0.25 + i * 0.25,
        balloon ? 1.9 + (i % 2) * 0.2 : 1.1,
        balloon ? 0.55 : 0.55,
      );
      g.add(item);
    });
    return g;
  }

  private buildTailor(pos: Pos): TailorEntry {
    const root = new THREE.Group();
    const y = this.d.groundY(pos.x, pos.z);
    root.position.set(pos.x, y, pos.z);
    const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.5, 0.3), lam(0x7a5a3a));
    wall.position.set(0, 1.25, -0.6);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.6), lam(0xc4162a));
    awning.position.set(0, 2.55, 0.1);
    awning.rotation.x = 0.18;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.6), lam(0x5a3d22));
    counter.position.set(0, 0.45, 0.3);
    root.add(wall, awning, counter);
    // Sign board with the shop name.
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    const c = cv.getContext('2d');
    if (c) {
      c.fillStyle = '#f4efe0';
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = '#7a1c1c';
      c.font = `bold 52px ${BENGALI_FONT}`;
      c.textAlign = 'center';
      c.fillText('দর্জি · TAILOR', 256, 80);
    }
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) }),
    );
    sign.position.set(0, 2.15, 0.62);
    root.add(sign);
    // Two mannequins in bright cloth.
    [-1.05, 1.05].forEach((x, i) => {
      const cloth = lam(i ? 0x1f6f8b : 0xe0a31a);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.8, 8), cloth);
      body.position.set(x, 1.3, 0.1);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lam(0xd4a574));
      head.position.set(x, 1.85, 0.1);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), lam(0x333333));
      pole.position.set(x, 0.45 + 0.5, 0.1);
      root.add(body, head, pole);
    });
    // Ring marker where you press E.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.1, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xf7c600, transparent: true, opacity: 0.85 }),
    );
    ring.position.set(0, 0.06, 2.4);
    root.add(ring);
    this.group.add(root);
    return { pos, ring, root };
  }

  // ---- per frame ------------------------------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    const p = this.d.player();
    const pos = p.position;
    const hour = this.d.hour();
    this.updateSeat(dt);
    this.updateReactions(dt);
    this.updateCrowd(pos);
    const calm = this.d.calm();

    for (const t of this.tailors) {
      const dist = Math.hypot(t.pos.x - pos.x, t.pos.z - pos.z);
      t.root.visible = dist < SHOW_RANGE;
      t.ring.scale.setScalar(1 + Math.sin(this.time * 3) * 0.06);
    }
    for (const h of this.hawkers) {
      const dist = Math.hypot(h.pos.x - pos.x, h.pos.z - pos.z);
      const on = isActive(h.spec, hour) && dist < SHOW_RANGE;
      h.root.visible = on;
      if (!on) continue;
      h.model.setDetail(dist < DETAIL_RANGE);
      h.model.animate(dt, 0, false);
      h.timer -= dt;
      if (h.timer <= 0) {
        h.timer = nextCallDelay(this.rng);
        if (dist < 14 && !calm && this.d.onFoot()) {
          this.d.say(hawkContext(h.spec.kind), {
            id: h.spec.id,
            position: () => h.model.headPosition(new THREE.Vector3()),
          });
        }
      }
    }
    for (const e of this.performers) {
      const dist = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
      const on = isActive(e.spec, hour) && dist < SHOW_RANGE;
      e.root.visible = on;
      e.tipCooldown = Math.max(0, e.tipCooldown - dt);
      if (!on) continue;
      const detail = dist < DETAIL_RANGE;
      for (const m of e.players) {
        m.setDetail(detail);
        m.animate(dt, 0, false);
      }
      for (const m of e.audience) {
        m.setDetail(detail);
        m.animate(dt, 0, false);
      }
      e.buskTimer -= dt;
      if (e.buskTimer <= 0) {
        e.buskTimer = BUSK_PHRASE_SECONDS;
        if (dist < BUSK_RANGE && !calm) this.d.busk(e.spec.kind, dist);
      }
    }
  }

  /** CR05: re-dress people who are out of sight when the part of the day changes. */
  private updateCrowd(pos: THREE.Vector3): void {
    const hour = this.d.hour();
    const band = crowdBand(hour);
    const list = this.d.pedestrians.list;
    if (band !== this.lastBand) {
      this.lastBand = band;
      this.bandDressed = [];
    }
    if (this.bandDressed.length !== list.length)
      this.bandDressed = new Array<number>(list.length).fill(-1);
    const school = isSchoolDay(this.d.dayOfYear());
    for (let n = 0, done = 0; n < list.length && done < REDRESS_PER_FRAME; n++) {
      const i = (this.cursor + n) % list.length;
      if (this.bandDressed[i] === band) continue;
      const ped = list[i]!;
      const r = ped.model.root.position;
      if (
        ped.claimed ||
        ped.state === 'knocked' ||
        Math.hypot(r.x - pos.x, r.z - pos.z) < REDRESS_NEAR
      )
        continue;
      const pick = pickLook(this.rng, hour, this.d.zoneAt(r.x, r.z), school);
      ped.model.applyLook(pick.look);
      this.bandDressed[i] = band;
      done++;
    }
    this.cursor = (this.cursor + REDRESS_PER_FRAME) % Math.max(1, list.length);
  }

  /** Counts for tests and the F3 overlay. */
  get stats(): { spots: number; hawkers: number; performers: number; tailors: number } {
    return {
      spots: this.spots.length,
      hawkers: this.hawkers.length,
      performers: this.performers.length,
      tailors: this.tailors.length,
    };
  }
}
