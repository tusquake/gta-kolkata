import { CanvasGame, type ButtonSpec } from './base';
import { clamp } from './common';
import { bi, circle, COLORS, rrect, text } from './draw';
import { GUESS_TIME, HilsaLogic, MAX_G, MIN_G, ROUNDS } from './hilsaLogic';
import type { Bilingual, MiniGameResult, Rng } from './types';

const SL = { x: 120, w: 400, y: 330 };

function fish(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#c9d6df';
  ctx.beginPath();
  ctx.ellipse(0, 0, len / 2, len / 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb2bf';
  ctx.beginPath();
  ctx.moveTo(len / 2 - 4, 0);
  ctx.lineTo(len / 2 + len / 6, -len / 6);
  ctx.lineTo(len / 2 + len / 6, len / 6);
  ctx.closePath();
  ctx.fill();
  circle(ctx, -len / 3, -len / 20, len / 30 + 2, '#222');
  ctx.restore();
}

export class HilsaGame extends CanvasGame {
  readonly id = 'hilsa';
  readonly title: Bilingual = { bn: 'ইলিশের বাজার', en: 'Hilsa Market' };
  readonly instructions: Bilingual = {
    bn: 'জলে ইলিশ দেখা মাত্র স্পেস/ট্যাপ করে ধরুন (আগে ধরলে পিছলে যাবে!)। দাঁড়িপাল্লার কাঁটা কাঁপবে, দেখে ওজন আন্দাজ করুন: ←/→ (±৫০ গ্রাম), ↑/↓ (±১০) বা স্লাইডার টেনে, এন্টারে ঠিক। ৬টি মাছ।',
    en: 'Grab the hilsa the moment it appears (too early and it slips!). The scale needle wobbles briefly: read it and estimate the weight with Left/Right (±50 g), Up/Down (±10) or drag the slider, then Enter. Six fish.',
  };
  readonly logic: HilsaLogic;
  private final: MiniGameResult | null = null;
  private sliding = false;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new HilsaLogic(rng);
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
      { label: { bn: 'ধরুন!', en: 'Grab!' }, code: 'Space' },
      { label: { bn: '−৫০', en: '-50g' }, code: 'ArrowLeft' },
      { label: { bn: '+৫০', en: '+50g' }, code: 'ArrowRight' },
      { label: { bn: 'ঠিক', en: 'Weigh!' }, code: 'Enter' },
    ];
  }
  key(code: string, down: boolean): void {
    if (!down) return;
    const l = this.logic;
    if (code === 'Space') {
      if (l.phase === 'wait' || l.phase === 'cue') l.grab();
      else l.confirm();
    } else if (code === 'Enter') l.confirm();
    else if (code === 'ArrowLeft') l.adjust(-50);
    else if (code === 'ArrowRight') l.adjust(50);
    else if (code === 'ArrowUp') l.adjust(10);
    else if (code === 'ArrowDown') l.adjust(-10);
  }
  pointer(x: number, y: number, type: 'down' | 'move' | 'up'): void {
    const l = this.logic;
    if (type === 'down' && (l.phase === 'wait' || l.phase === 'cue')) return l.grab();
    if (l.phase !== 'guess') return;
    if (type === 'down' && Math.abs(y - SL.y) < 30) this.sliding = true;
    if (type === 'up') this.sliding = false;
    if (this.sliding && type !== 'up')
      l.setGuess(MIN_G + clamp((x - SL.x) / SL.w, 0, 1) * (MAX_G - MIN_G));
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    ctx.fillStyle = '#31506b';
    ctx.fillRect(0, 0, 640, 400);
    // Tub of water
    rrect(ctx, 30, 70, 270, 200, 24, '#3f7ba8', '#c9d6df');
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(165, 170, 30 + i * 22 + ((l.t * 20) % 22), 0, Math.PI * 2);
      ctx.stroke();
    }
    const len = 110 + ((l.weight - 500) / 1500) * 120;
    if (l.phase === 'cue') {
      fish(ctx, 165, 170, len, Math.sin(l.t * 18) * 0.15);
      bi(ctx, { bn: 'এখন ধরুন!', en: 'GRAB IT!' }, 165, 50, 22, COLORS.accent, 'center', true);
    } else if (l.phase === 'wait') {
      bi(ctx, { bn: 'ইলিশের অপেক্ষা…', en: 'Waiting for a hilsa…' }, 165, 50, 15, COLORS.dim);
    } else if (l.phase !== 'over') fish(ctx, 165, 170, len, -0.1);
    // Scale dial
    circle(ctx, 470, 160, 90, '#f4f1e8', '#222', 4);
    for (let g = MIN_G; g <= MAX_G; g += 200) {
      const a = Math.PI + ((g - MIN_G) / (MAX_G - MIN_G)) * Math.PI;
      ctx.strokeStyle = '#222';
      ctx.lineWidth = g % 400 === 0 ? 3 : 1;
      ctx.beginPath();
      ctx.moveTo(470 + Math.cos(a) * 78, 160 + Math.sin(a) * 78);
      ctx.lineTo(470 + Math.cos(a) * 88, 160 + Math.sin(a) * 88);
      ctx.stroke();
      if (g % 400 === 0)
        text(
          ctx,
          `${g / 1000}`,
          470 + Math.cos(a) * 64,
          160 + Math.sin(a) * 64,
          11,
          '#222',
          'center',
        );
    }
    text(ctx, 'কেজি · kg', 470, 190, 11, '#555', 'center');
    let shown: number | null = null;
    if (l.phase === 'hint') shown = l.hintNow;
    else if (l.phase === 'guess') shown = l.guess;
    else if (l.phase === 'result') shown = l.weight;
    if (shown !== null) {
      const a = Math.PI + ((clamp(shown, MIN_G, MAX_G) - MIN_G) / (MAX_G - MIN_G)) * Math.PI;
      ctx.strokeStyle = l.phase === 'guess' ? COLORS.accent : '#d6322c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(470, 160);
      ctx.lineTo(470 + Math.cos(a) * 80, 160 + Math.sin(a) * 80);
      ctx.stroke();
    }
    circle(ctx, 470, 160, 6, '#222');
    // Phase text
    if (l.phase === 'hint')
      bi(ctx, { bn: 'কাঁটা দেখুন!', en: 'Watch the needle!' }, 470, 285, 14, COLORS.accent);
    if (l.phase === 'guess') {
      bi(ctx, { bn: 'ওজন কত?', en: 'How heavy?' }, 470, 285, 15, COLORS.accent);
      text(ctx, `${l.guess} গ্রাম · g`, 320, 300, 20, COLORS.ink, 'center', true);
      rrect(ctx, SL.x, SL.y - 5, SL.w, 10, 5, 'rgba(255,255,255,0.2)');
      const kx = SL.x + ((l.guess - MIN_G) / (MAX_G - MIN_G)) * SL.w;
      circle(ctx, kx, SL.y, 13, COLORS.accent, '#222', 2);
      text(ctx, `${Math.ceil(GUESS_TIME - l.t)}s`, 580, SL.y, 12, COLORS.dim, 'center');
    }
    if (l.phase === 'result') {
      const r = l.results[l.results.length - 1]!;
      bi(
        ctx,
        {
          bn: `আসল ওজন ${r.weight}g · আপনার ${r.guess}g`,
          en: `Real ${r.weight}g · you said ${r.guess}g`,
        },
        320,
        300,
        15,
      );
      text(ctx, `+${r.points}`, 320, 345, 30, COLORS.good, 'center', true);
    }
    rrect(ctx, 12, 8, 150, 26, 8, 'rgba(0,0,0,0.45)');
    text(ctx, `মাছ ${Math.min(l.round + 1, ROUNDS)}/${ROUNDS}  স্কোর ${l.score}`, 22, 21, 12);
  }
}
