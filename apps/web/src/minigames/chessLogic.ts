import { calcReward } from './common';
import {
  B,
  chooseMove,
  materialBalance,
  N,
  Position,
  Q,
  R,
  type ChessStatus,
  type Move,
} from './chessEngine';
import type { Bilingual, Rng } from './types';

export const TIME_LIMIT = 150;
const AI_DELAY = 0.45;

export type ChessEnd = 'playing' | 'win' | 'loss' | 'draw' | 'time-win' | 'time-loss' | 'time-draw';

/** Human (white) vs a 1-2 ply AI (black) with click-to-move. Adjudicated on material at the time limit. */
export class ChessLogic {
  pos: Position;
  selected = -1;
  targets: Move[] = [];
  /** Preferred promotion piece for the human. */
  promo: number = Q;
  history: Move[] = [];
  lastMove: Move | null = null;
  status: ChessStatus = 'playing';
  timeLeft = TIME_LIMIT;
  end: ChessEnd = 'playing';
  private aiTimer = 0;

  constructor(
    private readonly rng: Rng,
    /** AI search depth: 1 (easier, default) or 2. */
    private readonly depth: 1 | 2 = 1,
    fen?: string,
  ) {
    this.pos = fen ? Position.fromFen(fen) : Position.start();
    this.refresh();
  }

  get done(): boolean {
    return this.end !== 'playing';
  }
  get humanTurn(): boolean {
    return this.pos.turn === 1 && !this.done;
  }
  get won(): boolean {
    return this.end === 'win' || this.end === 'time-win';
  }
  get score(): number {
    return Math.max(0, Math.round(materialBalance(this.pos) / 10)) + (this.won ? 100 : 0);
  }

  private refresh(): void {
    this.status = this.pos.status();
    if (this.status === 'playing') return;
    if (this.status === 'checkmate') this.end = this.pos.turn === -1 ? 'win' : 'loss';
    else this.end = 'draw';
  }

  /** Click a square: select a piece, or move the selected piece there. */
  click(s: number): boolean {
    if (!this.humanTurn) return false;
    const mine = this.pos.board[s]! > 0;
    if (this.selected >= 0) {
      const cands = this.targets.filter((m) => m.to === s);
      if (cands.length) {
        const m = cands.find((c) => !c.promo || c.promo === this.promo) ?? cands[0]!;
        this.play(m);
        return true;
      }
    }
    if (mine) {
      this.selected = s;
      this.targets = this.pos.legalMoves().filter((m) => m.from === s);
    } else {
      this.selected = -1;
      this.targets = [];
    }
    return false;
  }

  play(m: Move): void {
    this.pos = this.pos.make(m);
    this.history.push(m);
    this.lastMove = m;
    this.selected = -1;
    this.targets = [];
    this.aiTimer = 0;
    this.refresh();
  }

  key(code: string, down: boolean): void {
    if (!down) return;
    if (code === 'KeyQ') this.promo = Q;
    else if (code === 'KeyR') this.promo = R;
    else if (code === 'KeyB') this.promo = B;
    else if (code === 'KeyN') this.promo = N;
  }

  update(dt: number): void {
    if (this.done) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.pos.turn === -1) {
      this.aiTimer += dt;
      if (this.aiTimer >= AI_DELAY) {
        const m = chooseMove(this.pos, this.depth, this.rng);
        if (m) this.play(m);
      }
    }
    if (this.timeLeft <= 0 && !this.done) {
      const bal = materialBalance(this.pos);
      this.end = bal >= 200 ? 'time-win' : bal <= -200 ? 'time-loss' : 'time-draw';
    }
  }

  summary(): { won: boolean; score: number; reward: number; message: Bilingual } {
    const won = this.won;
    const msgs: Record<ChessEnd, Bilingual> = {
      playing: { bn: '', en: '' },
      win: { bn: 'কিস্তিমাত! আপনি জিতলেন!', en: 'Checkmate! You win!' },
      loss: { bn: 'কিস্তিমাত, এবার হার মানতে হল।', en: 'Checkmate, you lost this one.' },
      draw: { bn: 'ড্র! খেলা সমান সমান।', en: 'A draw! Evenly matched.' },
      'time-win': {
        bn: 'সময় শেষ, আপনি এগিয়ে ছিলেন, জিত!',
        en: 'Time is up and you were ahead. You win!',
      },
      'time-loss': { bn: 'সময় শেষ, প্রতিপক্ষ এগিয়ে।', en: 'Time is up and the AI was ahead.' },
      'time-draw': { bn: 'সময় শেষ, সমান সমান।', en: 'Time is up, level material.' },
    };
    const draw = this.end === 'draw' || this.end === 'time-draw';
    return {
      won,
      score: this.score,
      reward: won
        ? calcReward([50, 250], this.end === 'win' ? 1 - this.history.length / 160 : 0.3, true)
        : draw
          ? 20
          : 0,
      message: msgs[this.end],
    };
  }
}
