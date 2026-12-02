import { calcReward } from './common';
import type { Bilingual, Rng } from './types';

export const TRACK = 52;
export const HOME = 56;
/** Absolute track squares where nobody can be captured (starts and stars). */
export const SAFE: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
/** Start square of each of the four seats. */
export const START: readonly number[] = [0, 13, 26, 39];
const SEAT_ORDER: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
const MAX_ROLLS = 220;

export interface LudoOptions {
  /** 2-4 players; player 0 is the human. */
  players?: number;
  /** Tokens per player, 1-4. */
  tokens?: number;
}

export interface LudoPlayer {
  seat: number;
  human: boolean;
  /** Progress of each token: -1 yard, 0..50 main track, 51..55 home column, 56 home. */
  tokens: number[];
}

export type LudoPhase = 'roll' | 'choose' | 'over';

/** Absolute track square for a token's progress, or null when in the yard or home column. */
export function absSquare(seat: number, p: number): number | null {
  if (p < 0 || p > 50) return null;
  return (START[seat]! + p) % TRACK;
}

/** Ludo with full movement, capture, safe-square and home rules. */
export class LudoLogic {
  readonly players: LudoPlayer[];
  turn = 0;
  dice = 0;
  phase: LudoPhase = 'roll';
  moves: number[] = [];
  winner: number | null = null;
  sixStreak = 0;
  rolls = 0;
  captures = 0;
  log: Bilingual | null = null;
  private timer = 0;
  readonly tokenCount: number;

  constructor(
    private readonly rng: Rng,
    opts: LudoOptions = {},
  ) {
    const n = Math.min(4, Math.max(2, opts.players ?? 2));
    this.tokenCount = Math.min(4, Math.max(1, opts.tokens ?? 2));
    this.players = SEAT_ORDER[n]!.map((seat, i) => ({
      seat,
      human: i === 0,
      tokens: Array.from({ length: this.tokenCount }, () => -1),
    }));
  }

  get done(): boolean {
    return this.phase === 'over';
  }
  get current(): LudoPlayer {
    return this.players[this.turn]!;
  }
  get humanTurn(): boolean {
    return this.current.human;
  }
  get humanWon(): boolean {
    return this.winner === 0;
  }

  /** Legal token indices for the current player with a given die value. */
  legalMoves(player: LudoPlayer, d: number): number[] {
    const out: number[] = [];
    player.tokens.forEach((p, i) => {
      if (p === HOME) return;
      if (p === -1 ? d === 6 : p + d <= HOME) out.push(i);
    });
    return out;
  }

  private nextTurn(): void {
    this.turn = (this.turn + 1) % this.players.length;
    this.sixStreak = 0;
    this.phase = 'roll';
    this.moves = [];
    this.timer = 0;
  }

  /** Roll the die for the current player (dice come from the injected rng). */
  roll(): number {
    if (this.phase !== 'roll') return this.dice;
    this.dice = 1 + Math.min(5, Math.floor(this.rng() * 6));
    this.rolls++;
    this.timer = 0;
    if (this.dice === 6) {
      this.sixStreak++;
      if (this.sixStreak >= 3) {
        this.log = { bn: 'পরপর তিন ছক্কা! চাল বাতিল', en: 'Three sixes in a row! Turn forfeited' };
        this.nextTurn();
        return this.dice;
      }
    }
    this.moves = this.legalMoves(this.current, this.dice);
    if (this.moves.length === 0) {
      this.log = { bn: 'চালার মতো কিছু নেই', en: 'No move possible' };
      if (this.rolls >= MAX_ROLLS) this.finishByCap();
      else this.nextTurn();
    } else this.phase = 'choose';
    return this.dice;
  }

  /** Squares-of-opponents captured when this token lands (used by the AI and the UI). */
  private victimsAt(player: LudoPlayer, newP: number): Array<[LudoPlayer, number]> {
    const sq = absSquare(player.seat, newP);
    if (sq === null || SAFE.has(sq)) return [];
    const out: Array<[LudoPlayer, number]> = [];
    for (const o of this.players) {
      if (o === player) continue;
      o.tokens.forEach((p, i) => {
        if (absSquare(o.seat, p) === sq) out.push([o, i]);
      });
    }
    return out;
  }

  /** Move one of the current player's tokens by the rolled value. */
  move(tokenIdx: number): boolean {
    if (this.phase !== 'choose' || !this.moves.includes(tokenIdx)) return false;
    const pl = this.current;
    const from = pl.tokens[tokenIdx]!;
    const to = from === -1 ? 0 : from + this.dice;
    let extra = this.dice === 6;
    pl.tokens[tokenIdx] = to;
    const victims = this.victimsAt(pl, to);
    for (const [o, i] of victims) o.tokens[i] = -1;
    if (victims.length) {
      this.captures += victims.length;
      extra = true;
      this.log = { bn: 'ধরে ফেললাম! আবার চাল', en: 'Captured! Roll again' };
    }
    if (to === HOME) {
      extra = true;
      this.log = { bn: 'ঘরে পৌঁছে গেল!', en: 'Token home!' };
    }
    if (pl.tokens.every((p) => p === HOME)) {
      this.winner = this.turn;
      this.phase = 'over';
      return true;
    }
    if (this.rolls >= MAX_ROLLS) {
      this.finishByCap();
      return true;
    }
    if (extra) {
      this.phase = 'roll';
      this.moves = [];
      this.timer = 0;
    } else this.nextTurn();
    return true;
  }

  private finishByCap(): void {
    const prog = this.players.map((p) => p.tokens.reduce((a, t) => a + Math.max(0, t + 1), 0));
    this.winner = prog.indexOf(Math.max(...prog));
    this.phase = 'over';
  }

  /** Simple priority AI: capture > home > leave yard > safe/column > progress, avoiding danger. */
  chooseAi(): number {
    const pl = this.current;
    let best = this.moves[0]!;
    let bestScore = -Infinity;
    for (const i of this.moves) {
      const from = pl.tokens[i]!;
      const to = from === -1 ? 0 : from + this.dice;
      let s = to / 10;
      if (this.victimsAt(pl, to).length) s += 100;
      if (to === HOME) s += 80;
      if (from === -1) s += 50;
      const sq = absSquare(pl.seat, to);
      if (sq !== null && SAFE.has(sq)) s += 30;
      if (to > 50) s += 25;
      s += this.danger(pl, from) * 18;
      s -= this.danger(pl, to) * 25;
      if (s > bestScore) {
        bestScore = s;
        best = i;
      }
    }
    return best;
  }

  /** Number of opponent tokens 1-6 squares behind progress `p` on an unsafe square. */
  private danger(pl: LudoPlayer, p: number): number {
    const sq = absSquare(pl.seat, p);
    if (sq === null || SAFE.has(sq)) return 0;
    let n = 0;
    for (const o of this.players) {
      if (o === pl) continue;
      for (const t of o.tokens) {
        const os = absSquare(o.seat, t);
        if (os === null) continue;
        const gap = (sq - os + TRACK) % TRACK;
        if (gap >= 1 && gap <= 6) n++;
      }
    }
    return n;
  }

  key(code: string, down: boolean): void {
    if (!down || !this.humanTurn) return;
    if (code === 'Space' || code === 'Enter') {
      if (this.phase === 'roll') this.roll();
      else if (this.phase === 'choose' && this.moves.length) this.move(this.moves[0]!);
    } else if (code.startsWith('Digit')) {
      const i = Number(code.slice(5)) - 1;
      if (i >= 0) this.move(i);
    }
  }

  /** Drives AI turns and auto-moves when the human has only one choice. */
  update(dt: number): void {
    if (this.done) return;
    this.timer += dt;
    if (this.timer < 0.4) return;
    if (!this.humanTurn) {
      if (this.phase === 'roll') this.roll();
      else if (this.phase === 'choose') this.move(this.chooseAi());
    } else if (this.phase === 'choose' && this.moves.length === 1 && this.timer > 0.7) {
      this.move(this.moves[0]!);
    }
  }

  get score(): number {
    const me = this.players[0]!;
    return me.tokens.filter((p) => p === HOME).length * 100 + (this.humanWon ? 100 : 0);
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const me = this.players[0]!;
    const home = me.tokens.filter((p) => p === HOME).length;
    const won = this.humanWon;
    return {
      won,
      score: this.score,
      reward: calcReward(
        [30, 100],
        won ? 0.5 + 0.5 * (this.captures > 0 ? 1 : 0) : home / this.tokenCount,
        won,
      ),
      message: won
        ? { bn: 'আপনি জিতলেন! আড্ডা জমে গেল!', en: 'You won! What a lively adda!' }
        : {
            bn: `এবার হল না, ${home}টি ঘুঁটি ঘরে। আবার চালুন!`,
            en: `Not this time, ${home} token(s) home. Go again!`,
          },
    };
  }
}
