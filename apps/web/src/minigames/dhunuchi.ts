import { CanvasGame, type ButtonSpec } from './base';
import {
  CHART_LENGTH,
  DhunuchiLogic,
  LANES,
  LANE_KEYS,
  LEAD,
  type BeatInfo,
} from './dhunuchiLogic';
import { bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

const LX = 160;
const LW = 80;
const HIT_Y = 330;
const LANE_COLORS = ['#ff7a59', '#f7c600', '#5fd068', '#59b8ff'];

export class DhunuchiGame extends CanvasGame {
  readonly id = 'dhunuchi';
  readonly title: Bilingual = { bn: 'ধুনুচি নাচ', en: 'Dhunuchi Rhythm' };
  readonly instructions: Bilingual = {
    bn: 'ধুনুচিগুলো নিচের দাগে এলে D F J K চাপুন (বা নিচের লেনে ট্যাপ করুন)। ঢাকের তাল ধীরে ধীরে দ্রুত হবে! ৫৫% নির্ভুল হলে জিত।',
    en: 'Press D F J K (or tap the lane) when each dhunuchi reaches the line. The dhak beat speeds up as you go! 55% accuracy wins.',
  };
  readonly logic: DhunuchiLogic;
  private final: MiniGameResult | null = null;
  private flash = [0, 0, 0, 0];
  private pulse = 0;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new DhunuchiLogic(rng);
    this.logic.onBeat(() => (this.pulse = 1));
  }
  /** Hook for the audio system: called on every beat with the current tempo. */
  onBeat(cb: (b: BeatInfo) => void): () => void {
    return this.logic.onBeat(cb);
  }
  get done(): boolean {
    return this.logic.done;
  }
  result(): MiniGameResult | null {
    if (!this.logic.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return LANE_KEYS.map((code, i) => ({
      label: { bn: ['ডি', 'এফ', 'জে', 'কে'][i]!, en: code.slice(3) },
      code,
      hold: true,
    }));
  }
  key(code: string, down: boolean): void {
    const lane = LANE_KEYS.indexOf(code);
    if (down && lane >= 0) this.flash[lane] = 0.15;
    this.logic.key(code, down);
  }
  pointer(x: number, _y: number, type: 'down' | 'move' | 'up'): void {
    if (type !== 'down') return;
    const lane = Math.floor((x - LX) / LW);
    if (lane >= 0 && lane < LANES) this.key(LANE_KEYS[lane]!, true);
  }
  protected step(dt: number): void {
    this.logic.update(dt);
    this.pulse = Math.max(0, this.pulse - dt * 5);
    this.flash = this.flash.map((f) => Math.max(0, f - dt));
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    const bg = ctx.createLinearGradient(0, 0, 0, 400);
    bg.addColorStop(0, '#3a1230');
    bg.addColorStop(1, '#1b0d2a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 400);
    // Lanes
    for (let i = 0; i < LANES; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.05 + this.flash[i]! * 2})`;
      ctx.fillRect(LX + i * LW + 2, 0, LW - 4, 400);
      circle(ctx, LX + i * LW + LW / 2, HIT_Y, 26 + this.pulse * 3, undefined, LANE_COLORS[i], 3);
      text(
        ctx,
        LANE_KEYS[i]!.slice(3),
        LX + i * LW + LW / 2,
        HIT_Y + 44,
        14,
        COLORS.dim,
        'center',
        true,
      );
    }
    for (const n of l.notes) {
      const dt = n.time - l.clock;
      if (n.result && n.result !== 'miss') continue;
      if (dt > LEAD || dt < -0.4) continue;
      const y = HIT_Y - (dt / LEAD) * (HIT_Y + 20);
      const x = LX + n.lane * LW + LW / 2;
      ctx.globalAlpha = n.result === 'miss' ? 0.3 : 1;
      circle(ctx, x, y, 20, LANE_COLORS[n.lane], '#fff', 3);
      circle(ctx, x, y, 8, '#3a1230');
      circle(ctx, x + Math.sin(l.clock * 6 + n.lane) * 4, y - 28, 5, 'rgba(255,255,255,0.35)');
      ctx.globalAlpha = 1;
    }
    // HUD
    rrect(ctx, 10, 10, 140, 120, 10, 'rgba(0,0,0,0.5)');
    text(ctx, `স্কোর · Score`, 20, 28, 12, COLORS.dim);
    text(ctx, `${l.score}`, 20, 52, 24, COLORS.accent, 'left', true);
    text(ctx, `কম্বো · Combo ${l.combo}`, 20, 82, 13);
    text(ctx, `তাল · ${Math.round(l.bpm)} BPM`, 20, 106, 13, COLORS.good);
    rrect(ctx, 500, 10, 130, 56, 10, 'rgba(0,0,0,0.5)');
    text(ctx, `নির্ভুল · Acc`, 510, 28, 12, COLORS.dim);
    const judged = l.perfect + l.good + l.missed;
    text(
      ctx,
      `${judged ? Math.round(((l.perfect + l.good * 0.6) / judged) * 100) : 100}%`,
      510,
      50,
      20,
      COLORS.ink,
      'left',
      true,
    );
    rrect(ctx, 10, 392, 620, 5, 2, 'rgba(255,255,255,0.15)');
    rrect(
      ctx,
      10,
      392,
      Math.max(4, 620 * Math.min(1, l.clock / (CHART_LENGTH + 1))),
      5,
      2,
      COLORS.accent,
    );
    const j = l.lastJudgement;
    if (j && l.clock - j.t < 0.5) {
      const m: Record<string, Bilingual> = {
        perfect: { bn: 'নিখুঁত!', en: 'Perfect!' },
        good: { bn: 'ভালো', en: 'Good' },
        miss: { bn: 'ফস্কালো', en: 'Miss' },
      };
      bi(
        ctx,
        m[j.j]!,
        320,
        200,
        20,
        j.j === 'miss' ? COLORS.bad : j.j === 'perfect' ? COLORS.accent : COLORS.good,
        'center',
        true,
      );
    }
  }
}
