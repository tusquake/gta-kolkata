import { CanvasGame, type ButtonSpec } from './base';
import { bar, bi, circle, COLORS, rrect, text } from './draw';
import { HaggleLogic } from './haggleLogic';
import type { Bilingual, MiniGameResult, Rng } from './types';

export class HaggleGame extends CanvasGame {
  readonly id = 'haggle';
  readonly title: Bilingual = { bn: 'দাম-দর', en: 'Daam-dor Haggling' };
  readonly instructions: Bilingual = {
    bn: '↑/↓ (বা বোতাম) দিয়ে আপনার দাম ঠিক করুন, এন্টার চেপে বলুন। দোকানদার পাল্টা দাম দেবে। A চাপলে তাঁর দামেই কিনবেন, W চাপলে চলে যাবেন। বেশি কম বললে ধৈর্য ফুরোবে! বাজেটের মধ্যে থাকুন।',
    en: 'Set your price with Up/Down (or the buttons) and press Enter to offer. The shopkeeper counters. A accepts the ask, W walks away. Lowballing drains their patience! Stay within your budget.',
  };
  readonly logic: HaggleLogic;
  private final: MiniGameResult | null = null;
  private delay = 0;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new HaggleLogic(rng);
  }
  get done(): boolean {
    return this.logic.done && this.delay <= 0;
  }
  result(): MiniGameResult | null {
    if (!this.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return [
      { label: { bn: '−১০', en: '-10' }, code: 'Minus10' },
      { label: { bn: '−৫', en: '-5' }, code: 'ArrowDown' },
      { label: { bn: '+৫', en: '+5' }, code: 'ArrowUp' },
      { label: { bn: '+১০', en: '+10' }, code: 'Plus10' },
      { label: { bn: 'দাম বলুন', en: 'Offer' }, code: 'Enter' },
      { label: { bn: 'আপনার দামে নিলাম', en: 'Accept ask' }, code: 'KeyA' },
      { label: { bn: 'চলে যাই', en: 'Walk away' }, code: 'KeyW' },
    ];
  }
  key(code: string, down: boolean): void {
    if (!down || this.logic.done) return;
    const l = this.logic;
    if (code === 'ArrowUp') l.adjust(5);
    else if (code === 'ArrowDown') l.adjust(-5);
    else if (code === 'Plus10') l.adjust(10);
    else if (code === 'Minus10') l.adjust(-10);
    else if (code === 'Enter' || code === 'Space') l.offer(l.offerAmount);
    else if (code === 'KeyA') l.acceptAsk();
    else if (code === 'KeyW') l.walkAway();
    if (l.done) this.delay = 1.8;
  }
  protected step(dt: number): void {
    if (this.logic.done && this.delay > 0) this.delay -= dt;
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    ctx.fillStyle = '#3b2f4a';
    ctx.fillRect(0, 0, 640, 400);
    // Awning
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#f7c600' : '#d6322c';
      ctx.fillRect(i * 80, 0, 80, 34);
    }
    // Shopkeeper
    const mood = l.patience / l.personality.startPatience;
    circle(ctx, 130, 190, 62, '#c68a5e');
    circle(ctx, 108, 176, 6, '#222');
    circle(ctx, 152, 176, 6, '#222');
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(100, 206);
    ctx.quadraticCurveTo(130, 196, 160, 206);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (l.phase === 'walked') ctx.arc(130, 238, 14, 1.15 * Math.PI, 1.85 * Math.PI);
    else if (mood > 0.4) ctx.arc(130, 214, 14, 0.15 * Math.PI, 0.85 * Math.PI);
    else ctx.arc(130, 238, 14, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(130, 140, 60, Math.PI, 2 * Math.PI);
    ctx.fill();
    bi(ctx, l.personality.name, 130, 285, 15, COLORS.accent, 'center', true);
    text(ctx, 'ধৈর্য · Patience', 130, 318, 11, COLORS.dim, 'center');
    bar(ctx, 70, 330, 120, 10, mood, mood > 0.4 ? COLORS.good : COLORS.bad);
    // Speech bubble
    rrect(ctx, 210, 50, 410, 92, 14, '#f4f1e8');
    text(ctx, l.line.bn, 226, 80, 15, '#1b1b1b', 'left', true);
    text(ctx, l.line.en, 226, 112, 12, '#444', 'left');
    // Item and prices
    rrect(ctx, 210, 156, 410, 232, 14, 'rgba(0,0,0,0.35)');
    bi(ctx, l.item.name, 415, 188, 18, COLORS.ink, 'center', true);
    text(ctx, `দোকানির দাম · Ask`, 300, 238, 12, COLORS.dim, 'center');
    text(ctx, `₹${l.ask}`, 300, 268, 30, COLORS.bad, 'center', true);
    text(ctx, `আপনার দাম · Your offer`, 415, 238, 12, COLORS.dim, 'center');
    text(ctx, `₹${l.offerAmount}`, 415, 268, 30, COLORS.accent, 'center', true);
    text(ctx, `বাজেট · Budget`, 530, 238, 12, COLORS.dim, 'center');
    text(ctx, `₹${l.budget}`, 530, 268, 30, COLORS.good, 'center', true);
    text(ctx, `রাউন্ড · Round ${l.round}/8`, 415, 330, 12, COLORS.dim, 'center');
    if (l.ask > l.budget)
      bi(
        ctx,
        { bn: 'দাম এখনও বাজেটের উপরে', en: 'Ask is still over budget' },
        415,
        362,
        13,
        COLORS.dim,
      );
    else if (!l.done)
      bi(
        ctx,
        { bn: 'এই দামে কিনতে পারেন!', en: 'You can afford this ask!' },
        415,
        362,
        13,
        COLORS.good,
      );
  }
}
