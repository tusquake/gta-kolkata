import { describe, expect, it } from 'vitest';
import { mulberry32 } from './common';
import { HOME, LudoLogic, SAFE, START, absSquare } from './ludoLogic';
import { createMiniGame, isMiniGameId, MINIGAME_IDS, MINIGAMES } from './registry';

const die = (d: number): number => (d - 0.5) / 6;
/** rng that yields the listed dice then zeros. */
function seq(...dice: number[]): () => number {
  let i = 0;
  return () => (i < dice.length ? die(dice[i++]!) : 0);
}

describe('ludo rules', () => {
  it('needs a six to leave the yard', () => {
    const g = new LudoLogic(seq(3, 6), { players: 2, tokens: 2 });
    g.roll();
    expect(g.phase).toBe('roll');
    expect(g.turn).toBe(1); // passed
    g.turn = 0;
    g.phase = 'roll';
    g.roll();
    expect(g.phase).toBe('choose');
    expect(g.moves).toEqual([0, 1]);
    g.move(0);
    expect(g.players[0]!.tokens[0]).toBe(0);
    expect(g.phase).toBe('roll'); // six = roll again
    expect(g.turn).toBe(0);
  });

  it('uses 2-4 players on the right seats', () => {
    expect(new LudoLogic(Math.random, { players: 2 }).players.map((p) => p.seat)).toEqual([0, 2]);
    expect(new LudoLogic(Math.random, { players: 4 }).players).toHaveLength(4);
    expect(new LudoLogic(Math.random, { players: 9 }).players).toHaveLength(4);
  });

  it('captures an opponent on an unsafe square and grants another roll', () => {
    const g = new LudoLogic(seq(3), { players: 2, tokens: 1 });
    // red progress 4 -> abs 4; green seat 2 start 26. Put green at abs 7: p = (7-26+52)%52 = 33
    g.players[0]!.tokens[0] = 4;
    g.players[1]!.tokens[0] = 33;
    expect(absSquare(2, 33)).toBe(7);
    g.roll(); // 3 -> red to p7 = abs 7
    g.move(0);
    expect(g.players[1]!.tokens[0]).toBe(-1);
    expect(g.captures).toBe(1);
    expect(g.turn).toBe(0);
    expect(g.phase).toBe('roll');
  });

  it('cannot capture on a safe square', () => {
    const g = new LudoLogic(seq(4), { players: 2, tokens: 1 });
    // red p4 -> p8 = abs 8 (star, safe); green sitting on abs 8
    g.players[0]!.tokens[0] = 4;
    g.players[1]!.tokens[0] = (8 - START[2]! + 52) % 52;
    expect(SAFE.has(8)).toBe(true);
    g.roll();
    g.move(0);
    expect(g.players[1]!.tokens[0]).not.toBe(-1);
    expect(g.turn).toBe(1);
  });

  it('requires an exact roll to reach home and grants another roll when home', () => {
    const g = new LudoLogic(seq(5, 4, 1), { players: 2, tokens: 2 });
    g.players[0]!.tokens = [52, -1];
    g.roll(); // 5 would overshoot (57): token 0 illegal; token 1 needs a six
    expect(g.moves).toEqual([]);
    expect(g.turn).toBe(1);
    g.turn = 0;
    g.phase = 'roll';
    g.roll(); // 4 -> 56 = HOME
    expect(g.moves).toEqual([0]);
    g.move(0);
    expect(g.players[0]!.tokens[0]).toBe(HOME);
    expect(g.turn).toBe(0); // another roll
  });

  it('three sixes in a row forfeit the turn', () => {
    const g = new LudoLogic(seq(6, 6, 6), { players: 2, tokens: 2 });
    g.roll();
    g.move(0);
    g.roll();
    g.move(g.moves[0]!);
    g.roll();
    expect(g.turn).toBe(1);
    expect(g.phase).toBe('roll');
  });

  it('the first player to bring every token home wins', () => {
    const g = new LudoLogic(seq(2), { players: 2, tokens: 1 });
    g.players[0]!.tokens[0] = 54;
    g.roll();
    g.move(0);
    expect(g.done).toBe(true);
    expect(g.humanWon).toBe(true);
    expect(g.summary().won).toBe(true);
  });

  it('AI-vs-AI games always finish with a winner (2, 3 and 4 players)', () => {
    for (const players of [2, 3, 4]) {
      for (let seed = 1; seed <= 5; seed++) {
        const g = new LudoLogic(mulberry32(seed * 7), { players, tokens: 2 });
        let n = 0;
        while (!g.done && n++ < 20000) {
          if (g.phase === 'roll') g.roll();
          else g.move(g.chooseAi());
        }
        expect(g.done).toBe(true);
        expect(g.winner).not.toBeNull();
      }
    }
  });

  it('driven through update() the human can finish a full game', () => {
    const g = new LudoLogic(mulberry32(21), { players: 2, tokens: 2 });
    let n = 0;
    while (!g.done && n++ < 200000) {
      if (g.humanTurn && g.phase === 'roll') g.key('Space', true);
      else if (g.humanTurn && g.phase === 'choose') g.move(g.chooseAi());
      g.update(1 / 60);
    }
    expect(g.done).toBe(true);
  });

  it('is deterministic for a seed', () => {
    const run = (): number[] => {
      const g = new LudoLogic(mulberry32(5), { players: 2, tokens: 2 });
      for (let i = 0; i < 60 && !g.done; i++) {
        if (g.phase === 'roll') g.roll();
        else g.move(g.chooseAi());
      }
      return g.players.flatMap((p) => p.tokens);
    };
    expect(run()).toEqual(run());
  });
});

describe('registry', () => {
  it('lists all eleven games with bilingual metadata and sane rewards', () => {
    expect(MINIGAME_IDS).toHaveLength(11);
    for (const id of MINIGAME_IDS) {
      const m = MINIGAMES[id];
      expect(m.id).toBe(id);
      for (const t of [m.title, m.description]) {
        expect(t.bn).not.toBe('');
        expect(t.en).not.toBe('');
      }
      expect(m.reward[0]).toBeGreaterThanOrEqual(20);
      expect(m.reward[1]).toBeLessThanOrEqual(250);
      expect(m.reward[0]).toBeLessThan(m.reward[1]);
      expect(isMiniGameId(id)).toBe(true);
    }
  });

  it('creates every game, headless-safe, with matching ids and instructions', () => {
    for (const id of MINIGAME_IDS) {
      const g = createMiniGame(id, mulberry32(1));
      expect(g.id).toBe(id);
      expect(g.title.bn).not.toBe('');
      expect(g.instructions?.en).toBeTruthy();
      expect(g.done).toBe(false);
      expect(g.result()).toBeNull();
      g.key('Space', true);
      g.key('Space', false);
    }
    expect(() => createMiniGame('nope')).toThrow();
  });

  it('self-ending games run headless to completion without a DOM', () => {
    // Games that wait for player input (football, ludo, haggle, chess) are covered by their logic tests.
    for (const id of MINIGAME_IDS) {
      if (['football', 'ludo', 'haggle', 'chess'].includes(id)) continue;
      const game = createMiniGame(id, mulberry32(2));
      // step() is protected; drive it directly because update() also draws to a canvas.
      const step = (game as unknown as { step: (dt: number) => void }).step.bind(game);
      let n = 0;
      while (!game.done && n++ < 60 * 60 * 6) step(1 / 60);
      expect(game.done).toBe(true);
      const r = game.result()!;
      expect(r.reward).toBeGreaterThanOrEqual(0);
      expect(r.reward).toBeLessThanOrEqual(250);
      expect(r.message.bn).not.toBe('');
    }
  });
});
