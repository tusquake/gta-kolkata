import { CanvasGame, type ButtonSpec } from './base';
import { ChessLogic, TIME_LIMIT } from './chessLogic';
import { fileOf, rankOf, sq } from './chessEngine';
import { bar, bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

const SQ = 44;
const OX = 144;
const OY = 24;
const GLYPH = ['', '♟', '♞', '♝', '♜', '♛', '♚'];

export class ChessGame extends CanvasGame {
  readonly id = 'chess';
  readonly title: Bilingual = { bn: 'আড্ডায় দাবা', en: 'Adda Chess' };
  readonly instructions: Bilingual = {
    bn: 'আপনি সাদা। ঘুঁটিতে ক্লিক/ট্যাপ করুন, তারপর সবুজ ঘরে। রাজাকে কিস্তিমাত করুন! সব নিয়ম আছে: ক্যাসলিং, এন-পাসঁ, প্রোমোশন (Q/R/B/N বা বোতাম)। সময় শেষে বেশি ঘুঁটি থাকলে জিত।',
    en: 'You play white. Click/tap a piece, then a highlighted square. Checkmate the king! Full rules: castling, en passant, promotion (choose Q/R/B/N or the buttons). If time runs out, being clearly ahead in material wins.',
  };
  readonly logic: ChessLogic;
  private final: MiniGameResult | null = null;

  constructor(rng: Rng = Math.random, depth: 1 | 2 = 1) {
    super();
    this.logic = new ChessLogic(rng, depth);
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
      { label: { bn: 'প্রোমোশন: মন্ত্রী', en: 'Promote Q' }, code: 'KeyQ' },
      { label: { bn: 'গজ', en: 'Rook' }, code: 'KeyR' },
      { label: { bn: 'বোড়ে-নৌকো', en: 'Bishop' }, code: 'KeyB' },
      { label: { bn: 'ঘোড়া', en: 'Knight' }, code: 'KeyN' },
    ];
  }
  key(code: string, down: boolean): void {
    this.logic.key(code, down);
  }
  pointer(x: number, y: number, type: 'down' | 'move' | 'up'): void {
    if (type !== 'down') return;
    const f = Math.floor((x - OX) / SQ);
    const r = 7 - Math.floor((y - OY) / SQ);
    if (f >= 0 && f < 8 && r >= 0 && r < 8) this.logic.click(sq(f, r));
  }
  protected step(dt: number): void {
    this.logic.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    rrect(ctx, OX - 10, OY - 10, SQ * 8 + 20, SQ * 8 + 20, 10, '#5a3a22');
    const checkSq = l.pos.inCheck() ? l.pos.kingSquare(l.pos.turn) : -1;
    for (let s = 0; s < 64; s++) {
      const f = fileOf(s);
      const r = rankOf(s);
      const x = OX + f * SQ;
      const y = OY + (7 - r) * SQ;
      ctx.fillStyle = (f + r) % 2 ? '#f0d9b5' : '#b58863';
      ctx.fillRect(x, y, SQ, SQ);
      if (l.lastMove && (l.lastMove.from === s || l.lastMove.to === s)) {
        ctx.fillStyle = 'rgba(247,198,0,0.35)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (s === l.selected) {
        ctx.fillStyle = 'rgba(95,208,104,0.5)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      if (s === checkSq) {
        ctx.fillStyle = 'rgba(255,80,60,0.55)';
        ctx.fillRect(x, y, SQ, SQ);
      }
      const p = l.pos.board[s]!;
      if (p) {
        const white = p > 0;
        ctx.font = `${SQ - 6}px "Noto Sans Symbols 2", "Segoe UI Symbol", "Apple Symbols", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = white ? '#222' : '#eee';
        ctx.strokeText(GLYPH[Math.abs(p)]!, x + SQ / 2, y + SQ / 2 + 2);
        ctx.fillStyle = white ? '#ffffff' : '#1c1c1c';
        ctx.fillText(GLYPH[Math.abs(p)]!, x + SQ / 2, y + SQ / 2 + 2);
      }
    }
    for (const m of l.targets) {
      const x = OX + fileOf(m.to) * SQ + SQ / 2;
      const y = OY + (7 - rankOf(m.to)) * SQ + SQ / 2;
      circle(
        ctx,
        x,
        y,
        l.pos.board[m.to] ? 18 : 7,
        l.pos.board[m.to] ? undefined : 'rgba(40,160,70,0.8)',
        'rgba(40,160,70,0.9)',
        3,
      );
    }
    for (let i = 0; i < 8; i++) {
      text(ctx, 'abcdefgh'[i]!, OX + i * SQ + SQ / 2, OY + 8 * SQ + 4, 9, COLORS.dim, 'center');
      text(ctx, String(8 - i), OX - 5, OY + i * SQ + SQ / 2, 9, COLORS.dim, 'right');
    }
    // Side panels
    rrect(ctx, 8, 24, 120, 110, 10, 'rgba(0,0,0,0.45)');
    bi(
      ctx,
      l.humanTurn
        ? { bn: 'আপনার চাল', en: 'Your move' }
        : { bn: 'প্রতিপক্ষ ভাবছে…', en: 'AI thinking…' },
      68,
      52,
      13,
      COLORS.accent,
      'center',
      true,
    );
    if (l.pos.inCheck() && !l.done)
      bi(ctx, { bn: 'কিস্তি!', en: 'Check!' }, 68, 94, 16, COLORS.bad, 'center', true);
    text(ctx, `সময় · Time`, 68, 116, 11, COLORS.dim, 'center');
    bar(ctx, 18, 124, 100, 7, l.timeLeft / TIME_LIMIT, l.timeLeft < 20 ? COLORS.bad : COLORS.good);
    rrect(ctx, 512, 24, 124, 60, 10, 'rgba(0,0,0,0.45)');
    text(ctx, 'প্রোমোশন · Promote', 574, 40, 10, COLORS.dim, 'center');
    text(
      ctx,
      GLYPH[l.promo]! + ' ' + 'QRBN'[[5, 4, 3, 2].indexOf(l.promo)],
      574,
      66,
      22,
      COLORS.accent,
      'center',
      true,
    );
  }
}
