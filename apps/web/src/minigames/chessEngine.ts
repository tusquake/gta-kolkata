/** Compact chess rules engine: legal moves, check/mate/stalemate, castling, en passant, promotion. */

export type Color = 1 | -1;
export const P = 1;
export const N = 2;
export const B = 3;
export const R = 4;
export const Q = 5;
export const K = 6;

export interface Move {
  from: number;
  to: number;
  /** Promotion piece type (N, B, R or Q). */
  promo?: number;
  ep?: boolean;
  castle?: boolean;
  double?: boolean;
}

export type ChessStatus = 'playing' | 'checkmate' | 'stalemate' | 'draw50' | 'insufficient';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const KNIGHT: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const KING: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const DIAG: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];
const ORTHO: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export const sq = (file: number, rank: number): number => rank * 8 + file;
export const fileOf = (s: number): number => s & 7;
export const rankOf = (s: number): number => s >> 3;
export const squareName = (s: number): string => 'abcdefgh'[fileOf(s)]! + (rankOf(s) + 1);
export const parseSquare = (n: string): number => sq(n.charCodeAt(0) - 97, Number(n[1]) - 1);

const FEN_PIECES: Record<string, number> = { p: P, n: N, b: B, r: R, q: Q, k: K };

export class Position {
  board: number[];
  turn: Color;
  /** Bits: 1 white king-side, 2 white queen-side, 4 black king-side, 8 black queen-side. */
  castling: number;
  /** En-passant target square or -1. */
  ep: number;
  halfmove: number;
  fullmove: number;

  constructor(
    board: number[],
    turn: Color = 1,
    castling = 15,
    ep = -1,
    halfmove = 0,
    fullmove = 1,
  ) {
    this.board = board;
    this.turn = turn;
    this.castling = castling;
    this.ep = ep;
    this.halfmove = halfmove;
    this.fullmove = fullmove;
  }

  static start(): Position {
    return Position.fromFen(START_FEN);
  }

  static fromFen(fen: string): Position {
    const [placement, side = 'w', cast = '-', ep = '-', half = '0', full = '1'] = fen
      .trim()
      .split(/\s+/);
    const board = new Array<number>(64).fill(0);
    placement!.split('/').forEach((row, i) => {
      const rank = 7 - i;
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') file += Number(ch);
        else {
          const t = FEN_PIECES[ch.toLowerCase()]!;
          board[sq(file++, rank)] = ch === ch.toUpperCase() ? t : -t;
        }
      }
    });
    let c = 0;
    if (cast.includes('K')) c |= 1;
    if (cast.includes('Q')) c |= 2;
    if (cast.includes('k')) c |= 4;
    if (cast.includes('q')) c |= 8;
    return new Position(
      board,
      side === 'w' ? 1 : -1,
      c,
      ep === '-' ? -1 : parseSquare(ep),
      Number(half),
      Number(full),
    );
  }

  toFen(): string {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = '';
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const p = this.board[sq(file, rank)]!;
        if (!p) empty++;
        else {
          if (empty) row += empty;
          empty = 0;
          const ch = 'pnbrqk'[Math.abs(p) - 1]!;
          row += p > 0 ? ch.toUpperCase() : ch;
        }
      }
      if (empty) row += empty;
      rows.push(row);
    }
    const cast =
      (this.castling & 1 ? 'K' : '') +
        (this.castling & 2 ? 'Q' : '') +
        (this.castling & 4 ? 'k' : '') +
        (this.castling & 8 ? 'q' : '') || '-';
    return `${rows.join('/')} ${this.turn === 1 ? 'w' : 'b'} ${cast} ${
      this.ep < 0 ? '-' : squareName(this.ep)
    } ${this.halfmove} ${this.fullmove}`;
  }

  clone(): Position {
    return new Position(
      this.board.slice(),
      this.turn,
      this.castling,
      this.ep,
      this.halfmove,
      this.fullmove,
    );
  }

  /** Is `s` attacked by any piece of colour `by`? */
  attacked(s: number, by: Color): boolean {
    const f = fileOf(s);
    const r = rankOf(s);
    const b = this.board;
    // Pawns: a pawn of colour `by` attacks diagonally forward, so look one rank back.
    const pr = r - by;
    if (pr >= 0 && pr < 8) {
      if (f > 0 && b[sq(f - 1, pr)] === by * P) return true;
      if (f < 7 && b[sq(f + 1, pr)] === by * P) return true;
    }
    for (const [df, dr] of KNIGHT) {
      const nf = f + df;
      const nr = r + dr;
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[sq(nf, nr)] === by * N) return true;
    }
    for (const [df, dr] of KING) {
      const nf = f + df;
      const nr = r + dr;
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[sq(nf, nr)] === by * K) return true;
    }
    const ray = (dirs: ReadonlyArray<readonly [number, number]>, a: number, c: number): boolean => {
      for (const [df, dr] of dirs) {
        let nf = f + df;
        let nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const p = b[sq(nf, nr)]!;
          if (p) {
            if (p === by * a || p === by * c) return true;
            break;
          }
          nf += df;
          nr += dr;
        }
      }
      return false;
    };
    return ray(DIAG, B, Q) || ray(ORTHO, R, Q);
  }

  kingSquare(color: Color): number {
    return this.board.indexOf(color * K);
  }

  inCheck(color: Color = this.turn): boolean {
    const k = this.kingSquare(color);
    return k >= 0 && this.attacked(k, -color as Color);
  }

  /** All pseudo-legal moves (may leave the own king in check). */
  pseudoMoves(): Move[] {
    const out: Move[] = [];
    const t = this.turn;
    const b = this.board;
    const add = (from: number, to: number, extra: Partial<Move> = {}): void => {
      out.push({ from, to, ...extra });
    };
    for (let s = 0; s < 64; s++) {
      const p = b[s]!;
      if (!p || Math.sign(p) !== t) continue;
      const type = Math.abs(p);
      const f = fileOf(s);
      const r = rankOf(s);
      if (type === P) {
        const startRank = t === 1 ? 1 : 6;
        const promoRank = t === 1 ? 7 : 0;
        const one = s + 8 * t;
        const addPawn = (to: number): void => {
          if (rankOf(to) === promoRank) for (const pr of [Q, R, B, N]) add(s, to, { promo: pr });
          else add(s, to);
        };
        if (!b[one]) {
          addPawn(one);
          if (r === startRank && !b[one + 8 * t]) add(s, one + 8 * t, { double: true });
        }
        for (const df of [-1, 1]) {
          const nf = f + df;
          if (nf < 0 || nf > 7) continue;
          const to = one + df;
          const tp = b[to]!;
          if (tp && Math.sign(tp) === -t) addPawn(to);
          else if (!tp && to === this.ep) add(s, to, { ep: true });
        }
      } else if (type === N || type === K) {
        for (const [df, dr] of type === N ? KNIGHT : KING) {
          const nf = f + df;
          const nr = r + dr;
          if (nf < 0 || nf > 7 || nr < 0 || nr > 7) continue;
          const to = sq(nf, nr);
          if (Math.sign(b[to]!) !== t) add(s, to);
        }
        if (type === K) this.castleMoves(s, add);
      } else {
        const dirs = type === B ? DIAG : type === R ? ORTHO : [...DIAG, ...ORTHO];
        for (const [df, dr] of dirs) {
          let nf = f + df;
          let nr = r + dr;
          while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const to = sq(nf, nr);
            const tp = b[to]!;
            if (tp) {
              if (Math.sign(tp) !== t) add(s, to);
              break;
            }
            add(s, to);
            nf += df;
            nr += dr;
          }
        }
      }
    }
    return out;
  }

  private castleMoves(
    s: number,
    add: (from: number, to: number, extra?: Partial<Move>) => void,
  ): void {
    const t = this.turn;
    const home = t === 1 ? 4 : 60;
    if (s !== home) return;
    const b = this.board;
    const kBit = t === 1 ? 1 : 4;
    const qBit = t === 1 ? 2 : 8;
    const enemy = -t as Color;
    if (!(this.castling & (kBit | qBit)) || this.attacked(home, enemy)) return;
    if (
      this.castling & kBit &&
      b[home + 3] === t * R &&
      !b[home + 1] &&
      !b[home + 2] &&
      !this.attacked(home + 1, enemy) &&
      !this.attacked(home + 2, enemy)
    )
      add(home, home + 2, { castle: true });
    if (
      this.castling & qBit &&
      b[home - 4] === t * R &&
      !b[home - 1] &&
      !b[home - 2] &&
      !b[home - 3] &&
      !this.attacked(home - 1, enemy) &&
      !this.attacked(home - 2, enemy)
    )
      add(home, home - 2, { castle: true });
  }

  /** Play a move and return the new position (this one is left untouched). */
  make(m: Move): Position {
    const n = this.clone();
    const b = n.board;
    const piece = b[m.from]!;
    const type = Math.abs(piece);
    const captured = b[m.to]!;
    b[m.to] = m.promo ? this.turn * m.promo : piece;
    b[m.from] = 0;
    if (m.ep) b[m.to - 8 * this.turn] = 0;
    if (m.castle) {
      if (m.to > m.from) {
        b[m.from + 1] = b[m.from + 3]!;
        b[m.from + 3] = 0;
      } else {
        b[m.from - 1] = b[m.from - 4]!;
        b[m.from - 4] = 0;
      }
    }
    if (type === K) n.castling &= this.turn === 1 ? ~3 : ~12;
    for (const s of [m.from, m.to]) {
      if (s === 0) n.castling &= ~2;
      else if (s === 7) n.castling &= ~1;
      else if (s === 56) n.castling &= ~8;
      else if (s === 63) n.castling &= ~4;
    }
    n.ep = m.double ? (m.from + m.to) / 2 : -1;
    n.halfmove = type === P || captured || m.ep ? 0 : this.halfmove + 1;
    if (this.turn === -1) n.fullmove++;
    n.turn = -this.turn as Color;
    return n;
  }

  legalMoves(): Move[] {
    const t = this.turn;
    return this.pseudoMoves().filter((m) => {
      const c = this.make(m);
      const k = c.kingSquare(t);
      return k >= 0 && !c.attacked(k, -t as Color);
    });
  }

  insufficientMaterial(): boolean {
    const minors: number[] = [];
    for (const p of this.board) {
      const t = Math.abs(p);
      if (t === P || t === R || t === Q) return false;
      if (t === N || t === B) minors.push(t);
    }
    return minors.length <= 1;
  }

  status(): ChessStatus {
    if (this.legalMoves().length === 0) return this.inCheck() ? 'checkmate' : 'stalemate';
    if (this.halfmove >= 100) return 'draw50';
    if (this.insufficientMaterial()) return 'insufficient';
    return 'playing';
  }
}

export function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves = pos.legalMoves();
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) n += perft(pos.make(m), depth - 1);
  return n;
}

const VALUE = [0, 100, 320, 330, 500, 900, 0];
/** Centre-control bonus (0 on the edge, up to 3 in the middle). */
const centre = (s: number): number => {
  const df = Math.min(fileOf(s), 7 - fileOf(s));
  const dr = Math.min(rankOf(s), 7 - rankOf(s));
  return Math.min(df, dr);
};

/** Static evaluation from the point of view of the side to move. */
export function evaluate(pos: Position): number {
  let score = 0;
  pos.board.forEach((p, s) => {
    if (!p) return;
    const t = Math.abs(p);
    let v = VALUE[t]!;
    if (t === P) v += centre(s) * 4 + (p > 0 ? rankOf(s) : 7 - rankOf(s)) * 3;
    else if (t === N || t === B) v += centre(s) * 6;
    score += Math.sign(p) * v;
  });
  return score * pos.turn;
}

const MATE = 100000;

function negamax(pos: Position, depth: number, alpha: number, beta: number, ply: number): number {
  const moves = pos.legalMoves();
  if (moves.length === 0) return pos.inCheck() ? -MATE + ply : 0;
  if (depth === 0) return evaluate(pos);
  // Captures first for better pruning.
  moves.sort((a, b) => Math.abs(pos.board[b.to]!) - Math.abs(pos.board[a.to]!));
  let best = -Infinity;
  for (const m of moves) {
    const v = -negamax(pos.make(m), depth - 1, -beta, -alpha, ply + 1);
    if (v > best) best = v;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Pick a move with a 1-2 ply search; `noise` (centipawns) adds variety so it is beatable. */
export function chooseMove(
  pos: Position,
  depth: 1 | 2,
  rng: () => number,
  noise = 25,
): Move | null {
  const moves = pos.legalMoves();
  if (!moves.length) return null;
  let best = moves[0]!;
  let bestScore = -Infinity;
  for (const m of moves) {
    const child = pos.make(m);
    const v = -negamax(child, depth - 1, -Infinity, Infinity, 1) + rng() * noise;
    if (v > bestScore) {
      bestScore = v;
      best = m;
    }
  }
  return best;
}

export function materialBalance(pos: Position): number {
  let s = 0;
  for (const p of pos.board) if (p) s += Math.sign(p) * VALUE[Math.abs(p)]!;
  return s;
}
