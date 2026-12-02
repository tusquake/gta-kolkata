import { CanvasGame, type ButtonSpec } from './base';
import { GOALS_TO_WIN, PENALTY_SHOTS, PenaltyLogic } from './footballLogic';
import { bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

const GOAL = { x: 170, y: 90, w: 300, h: 130 };

export class FootballGame extends CanvasGame {
  readonly id = 'football';
  readonly title: Bilingual = { bn: 'ময়দানে পেনাল্টি', en: 'Maidan Penalty Shoot-out' };
  readonly instructions: Bilingual = {
    bn: 'স্পেস চাপুন বা ট্যাপ করুন: প্রথমে দিক ঠিক করুন, তারপর জোর। ৫ শটে ৩ গোল করলে জিত! কোণের দিকে মারুন, তবে বাইরে নয়।',
    en: 'Press Space or tap: first lock the direction, then the power. Score 3 goals in 5 kicks. Aim for the corners, not outside the posts, and not too hard.',
  };
  readonly logic: PenaltyLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new PenaltyLogic(rng);
  }
  get done(): boolean {
    return this.logic.done;
  }
  result(): MiniGameResult | null {
    if (!this.logic.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return [{ label: { bn: 'মারুন!', en: 'Kick!' }, code: 'Space' }];
  }
  key(code: string, down: boolean): void {
    if (down && (code === 'Space' || code === 'Enter')) this.logic.press();
  }
  pointer(_x: number, _y: number, type: 'down' | 'move' | 'up'): void {
    if (type === 'down') this.logic.press();
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    // Maidan grass and sky
    ctx.fillStyle = '#9ad7f5';
    ctx.fillRect(0, 0, 640, 150);
    ctx.fillStyle = '#4fae52';
    ctx.fillRect(0, 150, 640, 250);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 150, 640, 3);
    // Goal
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 6;
    ctx.strokeRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    for (let i = 1; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(GOAL.x + (GOAL.w / 10) * i, GOAL.y);
      ctx.lineTo(GOAL.x + (GOAL.w / 10) * i, GOAL.y + GOAL.h);
      ctx.stroke();
    }
    // Keeper (generic orange jersey)
    const kx = GOAL.x + GOAL.w / 2 + l.keeperX * (GOAL.w / 2);
    const ky = GOAL.y + GOAL.h - 36;
    const lean = l.keeperX * 0.5;
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(lean);
    rrect(ctx, -14, -6, 28, 40, 8, '#ff8a2a');
    circle(ctx, 0, -18, 11, '#e3b08a');
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(-24, -2, 12, 8);
    ctx.fillRect(12, -2, 12, 8);
    ctx.restore();
    // Ball
    const bx0 = 320;
    const by0 = 340;
    let bx = bx0;
    let by = by0;
    let br = 14;
    if (l.phase === 'flight' || l.phase === 'outcome') {
      const t = l.phase === 'flight' ? l.flightT : 1;
      const tx = GOAL.x + GOAL.w / 2 + l.aimX * (GOAL.w / 2);
      const ty = GOAL.y + GOAL.h - 20 - l.power * (GOAL.h + 10);
      bx = bx0 + (tx - bx0) * t;
      by = by0 + (ty - by0) * t - Math.sin(t * Math.PI) * 30;
      br = 14 - 7 * t;
    }
    circle(ctx, bx, by, br, '#fff', '#222', 2);
    // Aim marker
    if (l.phase === 'aim' || l.phase === 'power') {
      const mx = GOAL.x + GOAL.w / 2 + (l.phase === 'aim' ? l.marker : l.aimX) * (GOAL.w / 2);
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mx, GOAL.y - 14);
      ctx.lineTo(mx, GOAL.y + GOAL.h);
      ctx.stroke();
    }
    if (l.phase === 'power') {
      rrect(ctx, 40, 150, 22, 190, 8, 'rgba(0,0,0,0.35)');
      const h = l.marker * 190;
      rrect(ctx, 40, 340 - h, 22, Math.max(8, h), 8, l.marker > 0.93 ? COLORS.bad : COLORS.accent);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(34, 340 - 0.93 * 190, 34, 2);
      bi(ctx, { bn: 'জোর', en: 'Power' }, 51, 138, 12);
    }
    // Scoreboard
    rrect(ctx, 14, 12, 190, 56, 10, 'rgba(0,0,0,0.5)');
    for (let i = 0; i < PENALTY_SHOTS; i++) {
      const o = l.history[i];
      const col = !o ? 'rgba(255,255,255,0.3)' : o === 'goal' ? COLORS.good : COLORS.bad;
      circle(ctx, 34 + i * 34, 30, 11, col);
    }
    text(ctx, `গোল ${l.goals} · Goals ${l.goals}/${GOALS_TO_WIN}`, 24, 54, 13);
    const msg: Record<string, Bilingual> = {
      goal: { bn: 'গোওওল!', en: 'GOAL!' },
      saved: { bn: 'কিপার বাঁচালো!', en: 'Saved!' },
      wide: { bn: 'পোস্টের বাইরে!', en: 'Wide!' },
      over: { bn: 'বারের উপর দিয়ে!', en: 'Over the bar!' },
    };
    if (l.phase === 'outcome' && l.lastOutcome) {
      bi(
        ctx,
        msg[l.lastOutcome]!,
        320,
        270,
        28,
        l.lastOutcome === 'goal' ? COLORS.good : COLORS.bad,
        'center',
        true,
      );
    }
    if (l.phase === 'aim' || l.phase === 'power') {
      bi(
        ctx,
        l.phase === 'aim'
          ? { bn: 'দিক ঠিক করুন', en: 'Lock direction' }
          : { bn: 'জোর ঠিক করুন', en: 'Lock power' },
        520,
        30,
        15,
      );
    }
  }
}
