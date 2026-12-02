import { describe, expect, it } from 'vitest';
import { mulberry32 } from './common';
import {
  chooseMove,
  parseSquare,
  perft,
  Position,
  Q,
  squareName,
  START_FEN,
  type Move,
} from './chessEngine';
import { ChessLogic } from './chessLogic';

const mv = (pos: Position, from: string, to: string, promo?: number): Move | undefined =>
  pos
    .legalMoves()
    .find((m) => squareName(m.from) === from && squareName(m.to) === to && m.promo === promo);

function play(pos: Position, ...moves: string[]): Position {
  let p = pos;
  for (const m of moves) {
    const found = mv(
      p,
      m.slice(0, 2),
      m.slice(2, 4),
      m[4] ? { q: 5, r: 4, b: 3, n: 2 }[m[4]] : undefined,
    );
    if (!found) throw new Error(`illegal ${m} in ${p.toFen()}`);
    p = p.make(found);
  }
  return p;
}

describe('chess move generation (perft)', () => {
  const cases: Array<[string, string, number[]]> = [
    ['start', START_FEN, [20, 400, 8902]],
    [
      'kiwipete',
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
      [48, 2039],
    ],
    ['endgame (pos 3)', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812]],
    [
      'promotions (pos 4)',
      'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
      [6, 264, 9467],
    ],
    ['pos 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486]],
  ];
  for (const [name, fen, counts] of cases) {
    it(`${name}: ${counts.join(', ')}`, () => {
      const pos = Position.fromFen(fen);
      counts.forEach((n, i) => expect(perft(pos, i + 1)).toBe(n));
    });
  }
});

describe('chess rules', () => {
  it('round-trips FEN', () => {
    for (const f of [
      START_FEN,
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    ])
      expect(Position.fromFen(f).toFen()).toBe(f);
  });

  it("detects fool's mate", () => {
    const p = play(Position.start(), 'f2f3', 'e7e5', 'g2g4', 'd8h4');
    expect(p.inCheck()).toBe(true);
    expect(p.legalMoves()).toHaveLength(0);
    expect(p.status()).toBe('checkmate');
  });

  it('detects stalemate and insufficient material', () => {
    expect(Position.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').status()).toBe('stalemate');
    expect(Position.fromFen('8/8/4k3/8/8/3K4/8/6B1 w - - 0 1').status()).toBe('insufficient');
    expect(Position.fromFen('8/8/4k3/8/8/3K4/8/6R1 w - - 0 1').status()).toBe('playing');
  });

  it('detects the fifty-move draw', () => {
    expect(Position.fromFen('8/8/4k3/8/8/3K4/8/6R1 w - - 100 80').status()).toBe('draw50');
  });

  it('castles both ways and moves the rook; rights vanish after', () => {
    const base = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const p = Position.fromFen(base);
    expect(mv(p, 'e1', 'g1')).toBeDefined();
    expect(mv(p, 'e1', 'c1')).toBeDefined();
    const after = p.make(mv(p, 'e1', 'g1')!);
    expect(after.toFen().split(' ')[0]).toBe('r3k2r/8/8/8/8/8/8/R4RK1');
    expect(after.castling & 3).toBe(0);
    expect(after.castling & 12).toBe(12);
  });

  it('cannot castle out of, through or into check, or without the rook', () => {
    expect(mv(Position.fromFen('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1'), 'e1', 'g1')).toBeUndefined(); // in check
    expect(mv(Position.fromFen('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1'), 'e1', 'g1')).toBeUndefined(); // through f1
    expect(mv(Position.fromFen('4k3/8/8/8/8/8/6r1/R3K2R w KQ - 0 1'), 'e1', 'g1')).toBeUndefined(); // into g1
    expect(mv(Position.fromFen('4k3/8/8/8/8/8/6r1/R3K2R w KQ - 0 1'), 'e1', 'c1')).toBeDefined();
    expect(mv(Position.fromFen('4k3/8/8/8/8/8/8/R3K3 w K - 0 1'), 'e1', 'g1')).toBeUndefined();
  });

  it('en passant is available for one move only and removes the pawn', () => {
    let p = play(Position.start(), 'e2e4', 'a7a6', 'e4e5', 'd7d5');
    const ep = mv(p, 'e5', 'd6');
    expect(ep?.ep).toBe(true);
    const after = p.make(ep!);
    expect(after.board[parseSquare('d5')]).toBe(0);
    p = play(p, 'h2h3', 'h7h6');
    expect(mv(p, 'e5', 'd6')).toBeUndefined();
  });

  it('en passant cannot expose the king to check', () => {
    // White king a5, black rook h5: capturing e5xd6 e.p. would remove both pawns from the 5th rank.
    const p = Position.fromFen('8/8/8/K2pP2r/8/8/8/7k w - d6 0 1');
    expect(mv(p, 'e5', 'd6')).toBeUndefined();
  });

  it('promotion generates four choices and places the chosen piece', () => {
    const p = Position.fromFen('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    const promos = p.legalMoves().filter((m) => m.from === parseSquare('a7'));
    expect(promos).toHaveLength(4);
    const q = p.make(mv(p, 'a7', 'a8', Q)!);
    expect(q.board[parseSquare('a8')]).toBe(Q);
    const n = p.make(mv(p, 'a7', 'a8', 2)!);
    expect(n.board[parseSquare('a8')]).toBe(2);
  });

  it('pinned pieces cannot leave the pin line', () => {
    const p = Position.fromFen('4r1k1/8/8/8/8/8/4B3/4K3 w - - 0 1');
    expect(p.legalMoves().filter((m) => m.from === parseSquare('e2'))).toHaveLength(0);
  });

  it('must resolve check', () => {
    const p = Position.fromFen('4k3/8/8/8/8/8/3n4/4K2R w K - 0 1');
    // knight on d2 does not give check here; add a rook check instead
    const c = Position.fromFen('4k3/8/8/8/8/8/8/r3K2R w K - 0 1');
    expect(c.inCheck()).toBe(true);
    for (const m of c.legalMoves()) expect(c.make(m).inCheck(1)).toBe(false);
    expect(p.inCheck()).toBe(false);
  });
});

describe('chess AI and game logic', () => {
  it('a 2-ply AI finds mate in one', () => {
    const p = Position.fromFen('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
    const m = chooseMove(p, 2, mulberry32(1))!;
    expect(squareName(m.from) + squareName(m.to)).toBe('a1a8');
  });

  it('a 2-ply AI does not hang its queen to a pawn', () => {
    const p = Position.fromFen('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1');
    const m = chooseMove(p, 2, mulberry32(1))!;
    const after = p.make(m);
    // Not moving the queen to a square attacked by the d5 pawn (c4/e4)
    expect(['c4', 'e4']).not.toContain(squareName(m.to));
    expect(after.inCheck(1)).toBe(false);
  });

  it('click-to-move works and the AI answers', () => {
    const g = new ChessLogic(mulberry32(1));
    expect(g.click(parseSquare('e2'))).toBe(false);
    expect(g.targets.map((m) => squareName(m.to)).sort()).toEqual(['e3', 'e4']);
    expect(g.click(parseSquare('e4'))).toBe(true);
    expect(g.pos.turn).toBe(-1);
    expect(g.click(parseSquare('d2'))).toBe(false); // not your turn
    g.update(1);
    expect(g.pos.turn).toBe(1);
    expect(g.history).toHaveLength(2);
  });

  it('human wins by checkmate and gets a reward in range', () => {
    const g = new ChessLogic(mulberry32(1), 1, '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
    g.click(parseSquare('a1'));
    g.click(parseSquare('a8'));
    expect(g.end).toBe('win');
    const s = g.summary();
    expect(s.won).toBe(true);
    expect(s.reward).toBeGreaterThanOrEqual(50);
    expect(s.reward).toBeLessThanOrEqual(250);
  });

  it('stalemate is a draw, and time adjudicates on material', () => {
    const d = new ChessLogic(mulberry32(1), 1, '7k/8/5QK1/8/8/8/8/8 w - - 0 1');
    d.click(parseSquare('f6'));
    d.click(parseSquare('f7'));
    expect(d.end).toBe('draw');
    expect(d.summary().won).toBe(false);

    const t = new ChessLogic(mulberry32(1), 1, '4k3/8/8/8/8/8/8/Q3K3 w - - 0 1');
    for (let i = 0; i < 200 * 60 && !t.done; i++) {
      t.timeLeft = Math.min(t.timeLeft, 0.01);
      t.update(1 / 60);
    }
    expect(['time-win', 'win', 'draw']).toContain(t.end);
  });

  it('AI-vs-AI games terminate legally', () => {
    let p = Position.start();
    const rng = mulberry32(3);
    for (let i = 0; i < 40 && p.status() === 'playing'; i++) {
      const m = chooseMove(p, 1, rng)!;
      expect(p.legalMoves().some((x) => x.from === m.from && x.to === m.to)).toBe(true);
      p = p.make(m);
    }
    expect(p.fullmove).toBeGreaterThan(1);
  });
});
