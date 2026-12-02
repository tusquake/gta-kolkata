import { CanvasGame, type ButtonSpec } from './base';
import { bar, bi, COLORS, rrect, text } from './draw';
import { CUTS_TO_WIN, DURATION, KiteLogic, STRING_MAX } from './kiteLogic';
import type { Bilingual, MiniGameResult, Rng } from './types';

const KITE_COLORS = ['#ff5d8f', '#59b8ff', '#5fd068', '#b565ff', '#ff9f43'];

function kite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  tilt: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(15, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, 22);
  ctx.moveTo(-15, 0);
  ctx.lineTo(15, 0);
  ctx.stroke();
  ctx.restore();
}

export class KiteGame extends CanvasGame {
  readonly id = 'kite';
  readonly title: Bilingual = { bn: 'ঘুড়ি ওড়ানো', en: 'Kite Flying' };
  readonly instructions: Bilingual = {
    bn: `বিশ্বকর্মা পুজোর আকাশ! ↑/↓/←/→ (বা টানুন) দিয়ে ঘুড়ি চালান, বাতাসের ধাক্কা সামলান। অন্য ঘুড়ির সুতোর উপর দিয়ে গিয়ে স্পেস চেপে ধরে টানুন, "ভো কাট্টা!" ${CUTS_TO_WIN}টি কাটুন। না টানলে আপনার সুতো ক্ষয়ে যাবে।`,
    en: `Vishwakarma Puja sky! Steer with the arrow keys (or drag) and fight the wind. Glide across a rival's string while holding Space to tighten and cut it ("Bho-kaatta!"). Cut ${CUTS_TO_WIN} kites. Crossing without tightening wears your own string.`,
  };
  readonly logic: KiteLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new KiteLogic(rng);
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
      { label: { bn: '▲ উপরে', en: 'Up' }, code: 'ArrowUp', hold: true },
      { label: { bn: '▼ নিচে', en: 'Down' }, code: 'ArrowDown', hold: true },
      { label: { bn: '◀', en: 'Back' }, code: 'ArrowLeft', hold: true },
      { label: { bn: '▶', en: 'Fwd' }, code: 'ArrowRight', hold: true },
      { label: { bn: 'টানুন!', en: 'Tighten' }, code: 'Space', hold: true },
    ];
  }
  key(code: string, down: boolean): void {
    this.logic.key(code, down);
  }
  pointer(x: number, y: number, type: 'down' | 'move' | 'up'): void {
    if (type === 'up') this.logic.target = null;
    else if (type === 'down' || this.logic.target) this.logic.target = { x, y };
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    const g = ctx.createLinearGradient(0, 0, 0, 400);
    g.addColorStop(0, '#5ab4e8');
    g.addColorStop(1, '#ffd8a8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 400);
    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) {
      const cx = ((((i * 230 - l.time * (8 + i * 3)) % 780) + 780) % 780) - 70;
      ctx.beginPath();
      ctx.ellipse(cx, 70 + i * 55, 50, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Rooftop skyline
    ctx.fillStyle = '#3a3358';
    const heights = [60, 90, 50, 110, 70, 95, 55, 80, 65, 100, 58, 85];
    heights.forEach((h, i) => {
      ctx.fillRect(i * 56 - 10, 390 - h, 52, h + 10);
      if (i % 3 === 1) {
        ctx.fillStyle = '#4b4470';
        ctx.fillRect(i * 56 + 8, 380 - h, 16, 12); // water tank
        ctx.fillStyle = '#3a3358';
      }
    });
    // Rival kites
    for (const r of l.rivals) {
      if (r.state === 'gone') continue;
      const col = KITE_COLORS[r.id % KITE_COLORS.length]!;
      if (r.state === 'flying') {
        const [ax, ay, bx, by] = l.stringOf(r);
        ctx.strokeStyle = r.cut > 0 ? COLORS.accent : 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5 + r.cut * 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        if (r.cut > 0) bar(ctx, r.x + 20, r.y - 30, 50, 6, r.cut, COLORS.accent);
      }
      kite(ctx, r.x, r.y, col, r.state === 'cut' ? r.y * 0.05 : 0.2);
      if (r.state === 'cut' && r.y < 400)
        text(ctx, 'ভো কাট্টা!', r.x, r.y - 30, 14, COLORS.accent, 'center', true);
    }
    // Player string & kite
    ctx.strokeStyle = l.stringHealth < 30 ? COLORS.bad : '#ffffff';
    ctx.lineWidth = l.tightening ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y + 20);
    ctx.quadraticCurveTo((l.x + 90) / 2 - 10, (l.y + 390) / 2 + 40, 90, 385);
    ctx.stroke();
    kite(ctx, l.x, l.y, '#ffd23f', Math.sin(l.time * 3) * 0.12);
    if (l.contact) {
      ctx.strokeStyle = l.tightening ? COLORS.good : COLORS.bad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    // HUD
    rrect(ctx, 10, 10, 210, 66, 10, 'rgba(0,0,0,0.5)');
    text(ctx, `কাটা · Cut ${l.cuts}/${CUTS_TO_WIN}`, 20, 28, 14, COLORS.accent, 'left', true);
    text(ctx, 'সুতো · String', 20, 48, 11);
    bar(
      ctx,
      110,
      44,
      100,
      8,
      l.stringHealth / STRING_MAX,
      l.stringHealth < 30 ? COLORS.bad : COLORS.good,
    );
    bar(ctx, 20, 62, 190, 5, 1 - l.time / DURATION, '#9fb2bf');
    if (l.contact)
      bi(
        ctx,
        l.tightening
          ? { bn: 'কাটছে…', en: 'Cutting…' }
          : { bn: 'স্পেস চেপে ধরুন!', en: 'Hold Space to tighten!' },
        420,
        30,
        16,
        l.tightening ? COLORS.good : COLORS.bad,
        'center',
        true,
      );
  }
}
