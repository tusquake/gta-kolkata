import { describe, expect, it } from 'vitest';
import { BAIL_PER_STAR, bailFactor, bailQuote, pricePerStar } from './bailBonds';
import { FighterBrain } from './fighterBrain';
import {
  BLOCK_HIT_COST,
  BLOCK_RECOVER_AT,
  DODGE_COOLDOWN,
  DODGE_COST,
  DODGE_SECONDS,
  GuardState,
} from './guard';
import {
  LATHI_DURABILITY,
  LATHI_RESPAWN,
  LATHI_SPOTS,
  LathiKit,
  LathiSpots,
  lathiSpec,
} from './lathi';
import { ATTACKS } from './melee';

describe('lathi', () => {
  it('has 4-6 spots', () => {
    expect(LATHI_SPOTS.length).toBeGreaterThanOrEqual(4);
    expect(LATHI_SPOTS.length).toBeLessThanOrEqual(6);
  });
  it('hits harder, reaches farther and breaks after its durability', () => {
    const s = lathiSpec(ATTACKS.punch1);
    expect(s.damage).toBeGreaterThan(ATTACKS.punch1.damage);
    expect(s.range).toBeGreaterThan(ATTACKS.punch1.range);
    const k = new LathiKit();
    expect(k.held).toBe(false);
    expect(k.pickUp()).toBe(true);
    expect(k.pickUp()).toBe(false);
    for (let i = 0; i < LATHI_DURABILITY - 1; i++) expect(k.use()).toBe(false);
    expect(k.use()).toBe(true);
    expect(k.held).toBe(false);
  });
  it('spots empty when taken and refill after the respawn time', () => {
    const sp = new LathiSpots();
    const a = LATHI_SPOTS[0]!;
    expect(sp.nearby(a.x, a.z)?.id).toBe(a.id);
    sp.take(a.id);
    expect(sp.nearby(a.x, a.z)).toBeNull();
    sp.update(LATHI_RESPAWN + 1);
    expect(sp.nearby(a.x, a.z)?.id).toBe(a.id);
  });
});

describe('guard', () => {
  it('blocking cuts damage and drains stamina', () => {
    const g = new GuardState();
    expect(g.update(0.1, true, 50)).toBeGreaterThan(0);
    const r = g.incoming(10);
    expect(r.outcome).toBe('blocked');
    expect(r.damage).toBeLessThan(10);
    expect(r.staminaCost).toBe(BLOCK_HIT_COST);
    expect(g.canAttack).toBe(false);
  });
  it('guard breaks at zero stamina until recovered', () => {
    const g = new GuardState();
    g.update(0.1, true, 50);
    g.update(0.1, true, 0);
    expect(g.blocking).toBe(false);
    g.update(0.1, true, BLOCK_RECOVER_AT - 1);
    expect(g.blocking).toBe(false);
    g.update(0.1, true, BLOCK_RECOVER_AT + 1);
    expect(g.blocking).toBe(true);
  });
  it('dodge is invulnerable, costs stamina and has a cooldown', () => {
    const g = new GuardState();
    expect(g.tryDodge(DODGE_COST - 1)).toBe(false);
    expect(g.tryDodge(50)).toBe(true);
    expect(g.incoming(10).outcome).toBe('dodged');
    expect(g.incoming(10).damage).toBe(0);
    g.update(DODGE_SECONDS + 0.01, false, 50);
    expect(g.dodging).toBe(false);
    expect(g.incoming(10).outcome).toBe('hit');
    expect(g.tryDodge(50)).toBe(false);
    g.update(DODGE_COOLDOWN + 0.1, false, 50);
    expect(g.tryDodge(50)).toBe(true);
  });
  it('fighters telegraph a punch', () => {
    const b = new FighterBrain('goon', true);
    b.update(0.1, 1);
    expect(b.mode).toBe('windup');
    b.update(0.2, 1);
    expect(b.telegraph).toBeGreaterThan(0);
  });
});

describe('bail bonds', () => {
  it('good reputation discounts, bad adds a surcharge', () => {
    expect(bailFactor(0)).toBe(1);
    expect(pricePerStar(100)).toBeLessThan(BAIL_PER_STAR);
    expect(pricePerStar(-100)).toBeGreaterThan(BAIL_PER_STAR);
  });
  it('clears as many stars as the money covers', () => {
    const q = bailQuote(5, BAIL_PER_STAR * 2 + 5, 0);
    expect(q.clears).toBe(2);
    expect(q.remaining).toBe(3);
    expect(q.cost).toBe(BAIL_PER_STAR * 2);
    expect(bailQuote(3, 99999, 0).remaining).toBe(0);
    expect(bailQuote(0, 100, 0).clears).toBe(0);
  });
});
