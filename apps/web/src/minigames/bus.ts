import { CanvasGame, type ButtonSpec } from './base';
import { BusLogic, LAST_STOP, STOPS } from './busLogic';
import { bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

export class BusGame extends CanvasGame {
  readonly id = 'bus-conductor';
  readonly title: Bilingual = { bn: 'বাস কন্ডাক্টর', en: 'Bus Conductor' };
  readonly instructions: Bilingual = {
    bn: 'স্টপ আসার আগে স্পেস/বোতামে হাঁক দিন: "আরো এগিয়ে যান, দাদা!" যাত্রীর ভাড়ার খুচরো গুনে দিন: ১, ২, ৫, ০(=১০) চেপে জমান, এন্টারে দিন, Backspace-এ মুছুন। নামার আগে ভাড়া নিন!',
    en: 'Shout the stop just before arriving (Space/button): "Aro egiye jan, dada!". Count out the passenger\'s change with 1, 2, 5, 0 (=10), Enter to hand it over, Backspace to clear. Collect fares before they get off!',
  };
  readonly logic: BusLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new BusLogic(rng);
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
      { label: { bn: 'হাঁক দিন!', en: 'Shout stop' }, code: 'Space' },
      { label: { bn: '+₹১', en: '+₹1' }, code: 'Digit1' },
      { label: { bn: '+₹২', en: '+₹2' }, code: 'Digit2' },
      { label: { bn: '+₹৫', en: '+₹5' }, code: 'Digit5' },
      { label: { bn: '+₹১০', en: '+₹10' }, code: 'Digit0' },
      { label: { bn: 'মুছুন', en: 'Clear' }, code: 'Backspace' },
      { label: { bn: 'খুচরো দিন', en: 'Give change' }, code: 'Enter' },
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
    // Route line
    ctx.fillStyle = '#25324d';
    ctx.fillRect(0, 0, 640, 110);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, 60);
    ctx.lineTo(600, 60);
    ctx.stroke();
    STOPS.forEach((s, i) => {
      const x = 40 + (560 / LAST_STOP) * i;
      const isNext = (l.phase === 'travel' ? l.stop : -1) === i;
      circle(
        ctx,
        x,
        60,
        isNext ? 9 : 6,
        l.called.has(i) ? COLORS.good : isNext ? COLORS.accent : '#ccc',
      );
      text(ctx, s.bn, x, 84, 10, COLORS.ink, 'center');
      text(ctx, s.en, x, 98, 8, COLORS.dim, 'center');
    });
    // Bus marker
    const pos =
      l.phase === 'travel'
        ? l.stop - Math.max(0, Math.min(1, l.timer / 4.5))
        : l.phase === 'dwell'
          ? l.stop
          : LAST_STOP;
    rrect(ctx, 40 + (560 / LAST_STOP) * pos - 16, 30, 32, 18, 5, '#e6492d');
    // Bus interior
    rrect(ctx, 14, 120, 612, 150, 12, '#1d2740', 'rgba(255,255,255,0.14)');
    const riders = l.riders;
    riders.forEach((p, i) => {
      const x = 44 + (i % 14) * 42;
      const y = 150 + Math.floor(i / 14) * 48;
      const isPayer = l.payer === p;
      circle(
        ctx,
        x,
        y,
        14,
        ['#e3b08a', '#c68a5e', '#a86f48'][p.id % 3],
        isPayer ? COLORS.accent : undefined,
        3,
      );
      text(
        ctx,
        STOPS[p.to]!.bn.slice(0, 5),
        x,
        y + 26,
        8,
        p.state === 'paid' ? COLORS.good : COLORS.ink,
        'center',
      );
    });
    const payer = l.payer;
    if (payer) {
      rrect(ctx, 14, 280, 300, 104, 12, 'rgba(0,0,0,0.4)');
      bi(ctx, { bn: 'যাত্রী ভাড়া দিচ্ছেন', en: 'Passenger paying' }, 164, 300, 13, COLORS.accent);
      text(ctx, `ভাড়া · Fare ₹${payer.fare}`, 30, 336, 14);
      text(ctx, `নোট · Note ₹${payer.note}`, 30, 360, 14);
      text(ctx, `${STOPS[payer.to]!.bn} · ${STOPS[payer.to]!.en}`, 160, 360, 11, COLORS.dim);
      rrect(ctx, 330, 280, 296, 104, 12, 'rgba(0,0,0,0.4)');
      bi(ctx, { bn: 'আপনার খুচরো', en: 'Your change tray' }, 478, 300, 13, COLORS.accent);
      text(ctx, `₹${l.tray}`, 478, 346, 34, COLORS.ink, 'center', true);
    } else {
      bi(
        ctx,
        { bn: 'এখন কেউ ভাড়া দিচ্ছে না', en: 'No one is paying right now' },
        320,
        330,
        16,
        COLORS.dim,
      );
    }
    text(ctx, `স্কোর · Score ${l.score}`, 626, 128, 12, COLORS.accent, 'right', true);
    if (l.canShout)
      bi(
        ctx,
        { bn: 'হাঁক দিন! আরো এগিয়ে যান!', en: 'Shout now!' },
        320,
        22,
        14,
        COLORS.accent,
        'center',
        true,
      );
    if (l.banner)
      bi(
        ctx,
        l.banner.text,
        320,
        255,
        16,
        l.banner.good ? COLORS.good : COLORS.bad,
        'center',
        true,
      );
  }
}
