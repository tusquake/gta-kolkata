import { describe, expect, it } from 'vitest';
import {
  COP_STUN_SECONDS,
  DOWN_SECONDS,
  FIGHTER_PROFILES,
  FLEE_SECONDS,
  FighterBrain,
} from './fighterBrain';

describe('FighterBrain', () => {
  it('a goon idles until the player comes within aggro range', () => {
    const b = new FighterBrain('goon');
    expect(b.mode).toBe('idle');
    b.update(0.1, 50);
    expect(b.mode).toBe('idle');
    b.update(0.1, 10);
    expect(b.mode).toBe('chase');
  });
  it('provoked fighters and cops start angry', () => {
    expect(new FighterBrain('provoked').mode).toBe('chase');
    expect(new FighterBrain('cop').mode).toBe('chase');
  });
  it('chases, winds up, strikes once, then recovers and chases again', () => {
    const b = new FighterBrain('goon', true);
    expect(b.update(0.1, 5).move).toBe('toward');
    expect(b.update(0.1, 1).move).toBe('none');
    expect(b.mode).toBe('windup');
    let strikes = 0;
    for (let t = 0; t < FIGHTER_PROFILES.goon.windup + 0.1; t += 0.05)
      if (b.update(0.05, 1).strike) strikes++;
    expect(strikes).toBe(1);
    expect(b.mode).toBe('recover');
    for (let t = 0; t < FIGHTER_PROFILES.goon.cooldown + 0.1; t += 0.05) b.update(0.05, 1);
    expect(b.mode).toBe('windup'); // still in reach: starts another punch
  });
  it('a hit stuns and interrupts a wind-up', () => {
    const b = new FighterBrain('goon', true);
    b.update(0.1, 1);
    expect(b.mode).toBe('windup');
    b.hit(5);
    expect(b.mode).toBe('stunned');
    for (let t = 0; t < 1; t += 0.1) expect(b.update(0.1, 1).strike).toBe(false);
  });
  it('is knocked out at 0 hp, then flees, then is gone', () => {
    const b = new FighterBrain('goon', true);
    expect(b.hit(FIGHTER_PROFILES.goon.hp)).toBe(true);
    expect(b.mode).toBe('down');
    expect(b.defeated).toBe(true);
    expect(b.update(DOWN_SECONDS + 0.1, 1).move).toBe('none');
    expect(b.mode).toBe('flee');
    expect(b.update(0.1, 1).move).toBe('away');
    b.update(FLEE_SECONDS + 0.1, 1);
    expect(b.gone).toBe(true);
    expect(b.hit(100)).toBe(false);
  });
  it('officers shake it off and come back with full hp', () => {
    const b = new FighterBrain('cop');
    expect(b.hit(1000)).toBe(false);
    expect(b.mode).toBe('stunned');
    expect(b.hp).toBe(FIGHTER_PROFILES.cop.hp);
    b.update(COP_STUN_SECONDS + 0.1, 20);
    expect(b.mode).toBe('chase');
    expect(b.defeated).toBe(false);
  });
  it('stands down when the player is no longer alive', () => {
    const b = new FighterBrain('goon', true);
    b.update(0.1, 1, false);
    expect(b.mode).toBe('idle');
    expect(b.update(0.1, 1, false).move).toBe('none');
  });
  it('goon punches are weak', () => {
    expect(FIGHTER_PROFILES.goon.damage).toBeLessThanOrEqual(6);
    expect(FIGHTER_PROFILES.cop.damage).toBeLessThanOrEqual(6);
  });
});
