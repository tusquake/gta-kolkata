import { CanvasGame, type ButtonSpec } from './base';
import { bi, circle, COLORS, rrect, text } from './draw';
import { absSquare, HOME, LudoLogic, SAFE, START, TRACK, type LudoOptions } from './ludoLogic';
import type { Bilingual, MiniGameResult, Rng } from './types';

const SEAT_COLOR = ['#e8453c', '#3fae49', '#f7c600', '#3a8ee6'];
const CELL = 25;
const OX = 320 - (13 * CELL) / 2;
const OY = 200 - (13 * CELL) / 2;

function ringPos(i: number): [number, number] {
  let gx: number;
  let gy: number;
  if (i < 13) [gx, gy] = [i, 0];
  else if (i < 26) [gx, gy] = [13, i - 13];
  else if (i < 39) [gx, gy] = [13 - (i - 26), 13];
  else [gx, gy] = [0, 13 - (i - 39)];
  return [OX + gx * CELL, OY + gy * CELL];
}

export function tokenPos(seat: number, p: number, idx: number): [number, number] {
  if (p === -1) {
    const [cx, cy] = ringPos(START[seat]!);
    const sx = cx < 320 ? 1 : -1;
    const sy = cy < 200 ? 1 : -1;
    return [cx + sx * (34 + (idx % 2) * 24), cy + sy * (34 + Math.floor(idx / 2) * 24)];
  }
  if (p <= 50) return ringPos(absSquare(seat, p)!);
  const [ex, ey] = ringPos(absSquare(seat, 50)!);
  const f = Math.min(6, p - 50) / 6.5;
  return [ex + (320 - ex) * f, ey + (200 - ey) * f];
}

export class LudoGame extends CanvasGame {
  readonly id = 'ludo';
  readonly title: Bilingual = { bn: 'আড্ডায় লুডো', en: 'Adda Ludo' };
  readonly instructions: Bilingual = {
    bn: 'ছক্কা পড়লে ঘুঁটি বেরোয়। স্পেস/বোতামে ছক্কা চালুন, তারপর ঘুঁটিতে ক্লিক/ট্যাপ করুন (বা ১, ২ চাপুন)। প্রতিপক্ষের ঘুঁটিতে নামলে সে ঘরে ফেরে (তারা-ঘর নিরাপদ)। ছক্কায় আবার চাল। সব ঘুঁটি আগে ঘরে তুলুন!',
    en: 'Roll a six to bring a token out. Press Space/the button to roll, then click/tap a token (or press 1, 2). Landing on an opponent sends it back (star squares are safe). Sixes, captures and reaching home give another roll. Get all tokens home first!',
  };
  readonly logic: LudoLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random, opts: LudoOptions = {}) {
    super();
    this.logic = new LudoLogic(rng, opts);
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
      { label: { bn: 'ছক্কা চালুন', en: 'Roll' }, code: 'Space' },
      { label: { bn: 'ঘুঁটি ১', en: 'Token 1' }, code: 'Digit1' },
      { label: { bn: 'ঘুঁটি ২', en: 'Token 2' }, code: 'Digit2' },
      { label: { bn: 'ঘুঁটি ৩', en: 'Token 3' }, code: 'Digit3' },
      { label: { bn: 'ঘুঁটি ৪', en: 'Token 4' }, code: 'Digit4' },
    ].slice(0, 1 + this.logic.tokenCount);
  }
  key(code: string, down: boolean): void {
    this.logic.key(code, down);
  }
  pointer(x: number, y: number, type: 'down' | 'move' | 'up'): void {
    const l = this.logic;
    if (type !== 'down' || !l.humanTurn) return;
    if (l.phase === 'roll') return l.key('Space', true);
    let best = -1;
    let bd = 24;
    for (const i of l.moves) {
      const [tx, ty] = tokenPos(l.current.seat, l.current.tokens[i]!, i);
      const d = Math.hypot(tx - x, ty - y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) l.move(best);
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    rrect(ctx, OX - 70, OY - 36, 13 * CELL + 140, 13 * CELL + 72, 16, '#e9d9b5');
    // Home triangles / centre
    circle(ctx, 320, 200, 26, '#f4ecd6', '#8a6f3a', 2);
    for (let i = 0; i < TRACK; i++) {
      const [x, y] = ringPos(i);
      const startSeat = START.indexOf(i);
      rrect(
        ctx,
        x - 11,
        y - 11,
        22,
        22,
        4,
        startSeat >= 0 ? SEAT_COLOR[startSeat] : '#fffaf0',
        '#8a6f3a',
      );
      if (SAFE.has(i) && startSeat < 0) text(ctx, '★', x, y, 14, '#d29b00', 'center', true);
    }
    for (const pl of l.players) {
      for (let j = 0; j < 5; j++) {
        const [x, y] = tokenPos(pl.seat, 51 + j, 0);
        rrect(ctx, x - 9, y - 9, 18, 18, 4, SEAT_COLOR[pl.seat], 'rgba(0,0,0,0.3)');
      }
      for (let k = 0; k < l.tokenCount; k++) {
        const [x, y] = tokenPos(pl.seat, -1, k);
        circle(ctx, x, y, 13, 'rgba(0,0,0,0.12)', SEAT_COLOR[pl.seat], 2);
      }
    }
    // Tokens (stack offsets so overlapping tokens stay visible)
    const seen = new Map<string, number>();
    for (const pl of l.players) {
      pl.tokens.forEach((p, i) => {
        let [x, y] = tokenPos(pl.seat, p === HOME ? 56 : p, i);
        if (p === HOME) {
          x += (pl.seat % 2 ? 1 : -1) * (8 + i * 5);
          y += (pl.seat < 2 ? -1 : 1) * (8 + i * 5);
        }
        const key = `${Math.round(x)},${Math.round(y)}`;
        const n = seen.get(key) ?? 0;
        seen.set(key, n + 1);
        x += n * 5;
        y -= n * 5;
        const legal = pl === l.current && l.phase === 'choose' && l.moves.includes(i) && pl.human;
        circle(ctx, x, y, 11, SEAT_COLOR[pl.seat], legal ? '#fff' : '#222', legal ? 4 : 2);
        if (pl.human) text(ctx, String(i + 1), x, y, 11, '#111', 'center', true);
      });
    }
    // Dice and status
    const cur = l.current;
    rrect(ctx, 12, 12, 110, 100, 12, 'rgba(0,0,0,0.5)');
    circle(ctx, 30, 30, 8, SEAT_COLOR[cur.seat]);
    text(ctx, cur.human ? 'আপনার চাল' : 'প্রতিপক্ষ', 44, 30, 12);
    rrect(ctx, 42, 50, 50, 50, 8, '#fff');
    text(ctx, l.dice ? String(l.dice) : '–', 67, 76, 30, '#111', 'center', true);
    if (l.humanTurn && !l.done)
      bi(
        ctx,
        l.phase === 'roll'
          ? { bn: 'ছক্কা চালুন!', en: 'Roll the die!' }
          : { bn: 'ঘুঁটি বেছে নিন', en: 'Pick a token' },
        530,
        30,
        15,
        COLORS.accent,
        'center',
        true,
      );
    if (l.log) bi(ctx, l.log, 530, 70, 12, COLORS.dim);
  }
}
