import { CanvasGame, type ButtonSpec } from './base';
import { ChaLogic, DURATION, MAX_QUEUE, WIN_EARNINGS, type Water } from './chaLogic';
import { bar, bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

const WATER_COLOR: Record<Water, string> = { tok: '#e0b13a', jhal: '#5fae4b', mishti: '#c0733b' };
const WATER_LABEL: Record<Water, Bilingual> = {
  tok: { bn: 'টক', en: 'Tok' },
  jhal: { bn: 'ঝাল', en: 'Jhal' },
  mishti: { bn: 'মিষ্টি', en: 'Mishti' },
};
const SKIN = ['#e3b08a', '#c68a5e', '#a86f48', '#f0c7a0'];

export class ChaGame extends CanvasGame {
  readonly id = 'cha-phuchka';
  readonly title: Bilingual = { bn: 'চা ও ফুচকার ভিড়', en: 'Cha & Phuchka Rush' };
  readonly instructions: Bilingual = {
    bn: 'সামনের খদ্দেরকে পরিবেশন করুন। চা: স্পেস চেপে ধরে ভাঁড় ভরুন, দাগে ছাড়ুন। ফুচকা: F দিয়ে পুর ভরুন, তারপর ১ টক / ২ ঝাল / ৩ মিষ্টি জল। পরপর খুশি করলে কম্বো!',
    en: `Serve the front customer. Cha: hold Space to fill the bhar and release at the line. Phuchka: press F for filling, then 1 tok / 2 jhal / 3 mishti water in the order shown. Chain happy customers for a combo. Earn ₹${WIN_EARNINGS} in 60 s.`,
  };
  readonly logic: ChaLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new ChaLogic(rng);
  }
  get done(): boolean {
    return this.logic.done;
  }
  result(): MiniGameResult | null {
    if (!this.logic.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return [
      { label: { bn: 'চা ঢালুন', en: 'Pour (hold)' }, code: 'Space', hold: true },
      { label: { bn: 'পুর (F)', en: 'Filling' }, code: 'KeyF' },
      { label: { bn: '১ টক', en: 'Tok' }, code: 'Digit1' },
      { label: { bn: '২ ঝাল', en: 'Jhal' }, code: 'Digit2' },
      { label: { bn: '৩ মিষ্টি', en: 'Mishti' }, code: 'Digit3' },
    ];
  }
  key(code: string, down: boolean): void {
    this.logic.key(code, down);
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    // Stall counter
    ctx.fillStyle = '#2b3a55';
    ctx.fillRect(0, 0, 640, 400);
    ctx.fillStyle = '#7a4b25';
    ctx.fillRect(0, 300, 640, 100);
    // Queue (left to right, front first)
    for (let i = 0; i < MAX_QUEUE; i++) {
      const c = l.queue[i];
      const x = 60 + i * 80;
      if (!c) {
        circle(ctx, x, 120, 24, 'rgba(255,255,255,0.06)');
        continue;
      }
      const frac = c.patience / c.maxPatience;
      circle(ctx, x, 120, 26, SKIN[c.id % SKIN.length], i === 0 ? COLORS.accent : undefined, 3);
      circle(ctx, x - 9, 114, 3, '#222');
      circle(ctx, x + 9, 114, 3, '#222');
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (frac > 0.4) ctx.arc(x, 124, 9, 0.15 * Math.PI, 0.85 * Math.PI);
      else ctx.arc(x, 136, 9, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      bar(ctx, x - 26, 154, 52, 7, frac, frac > 0.4 ? COLORS.good : COLORS.bad);
      text(ctx, c.kind === 'cha' ? 'চা' : 'ফুচকা', x, 176, 12, COLORS.ink, 'center');
    }
    const c = l.front;
    if (c?.kind === 'cha') {
      // Bhar with a level line
      const bx = 480;
      const by = 130;
      ctx.beginPath();
      ctx.moveTo(bx - 50, by);
      ctx.lineTo(bx + 50, by);
      ctx.lineTo(bx + 34, by + 150);
      ctx.lineTo(bx - 34, by + 150);
      ctx.closePath();
      ctx.fillStyle = '#a65a32';
      ctx.fill();
      const h = Math.min(l.level, 1.05) * 140;
      ctx.fillStyle = l.level > 1 ? COLORS.bad : '#d9a066';
      ctx.save();
      ctx.clip();
      ctx.fillRect(bx - 60, by + 150 - h, 120, h);
      ctx.restore();
      const ty = by + 148 - c.target * 140;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx - 62, ty);
      ctx.lineTo(bx + 62, ty);
      ctx.stroke();
      bi(ctx, { bn: 'এই দাগ পর্যন্ত', en: 'Fill to the line' }, bx, 90, 14, COLORS.accent);
    } else if (c) {
      // Plate with the order sequence
      text(ctx, 'ফুচকার অর্ডার · Order', 400, 80, 14, COLORS.accent, 'center', true);
      c.order.forEach((w, i) => {
        const x = 300 + i * 56;
        const done = i < c.served;
        circle(
          ctx,
          x,
          150,
          22,
          done ? 'rgba(255,255,255,0.15)' : WATER_COLOR[w],
          i === c.served ? '#fff' : undefined,
          3,
        );
        text(ctx, WATER_LABEL[w].bn, x, 146, 12, '#111', 'center', true);
        text(ctx, WATER_LABEL[w].en, x, 160, 9, '#111', 'center');
        if (done) text(ctx, '✓', x, 150, 20, COLORS.good, 'center', true);
      });
      const next = c.order[c.served];
      bi(
        ctx,
        c.filled
          ? { bn: `এবার জল: ${next ? WATER_LABEL[next].bn : ''}`, en: 'Now the water!' }
          : { bn: 'আগে পুর ভরুন (F)', en: 'Fill first (F)' },
        400,
        215,
        16,
        c.filled ? COLORS.good : COLORS.ink,
      );
      circle(ctx, 400, 270, 40, '#d8d2c2');
      for (let i = 0; i < c.served; i++)
        circle(
          ctx,
          400 + Math.cos(i * 1.7) * 22,
          270 + Math.sin(i * 1.7) * 16,
          11,
          '#e8b252',
          '#8a5a1c',
          2,
        );
    } else {
      bi(ctx, { bn: 'খদ্দেরের অপেক্ষা…', en: 'Waiting for customers…' }, 400, 150, 18, COLORS.dim);
    }
    // HUD
    rrect(ctx, 10, 10, 260, 40, 8, 'rgba(0,0,0,0.5)');
    text(ctx, `₹${l.earnings}/${WIN_EARNINGS}`, 22, 30, 18, COLORS.accent, 'left', true);
    text(ctx, `কম্বো · Combo ×${l.multiplier.toFixed(2)}`, 120, 30, 12);
    bar(ctx, 10, 56, 260, 8, l.time / DURATION, l.time < 10 ? COLORS.bad : COLORS.good);
    if (l.feedback)
      bi(
        ctx,
        l.feedback.text,
        320,
        250,
        22,
        l.feedback.good ? COLORS.good : COLORS.bad,
        'center',
        true,
      );
  }
}
