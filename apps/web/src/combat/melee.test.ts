import { describe, expect, it } from 'vitest';
import { ATTACKS, COMBO_WINDOW, MeleeState, inCone } from './melee';

/** Runs a swing to the end, returning the spec if it landed. */
function swing(m: MeleeState): string | null {
  let landed: string | null = null;
  for (let i = 0; i < 200 && m.busy; i++) {
    const r = m.update(0.01);
    if (r) landed = r.kind;
  }
  return landed;
}

describe('inCone', () => {
  // heading 0 faces +z
  it('hits things in front within range', () => {
    expect(inCone(0, 0, 0, 0, 1.5, 2, 0.8)).toBe(true);
    expect(inCone(0, 0, 0, 0, 3, 2, 0.8)).toBe(false);
  });
  it('misses things behind or far to the side', () => {
    expect(inCone(0, 0, 0, 0, -1.5, 2, 0.8)).toBe(false);
    expect(inCone(0, 0, 0, 1.9, 0, 2, 0.8)).toBe(false);
  });
  it('follows the heading and handles angle wrap', () => {
    expect(inCone(0, 0, Math.PI / 2, 1.5, 0, 2, 0.5)).toBe(true);
    expect(inCone(0, 0, Math.PI, 0, -1.5, 2, 0.5)).toBe(true);
    expect(inCone(0, 0, -Math.PI + 0.05, 0.05, -1.5, 2, 0.5)).toBe(true);
  });
  it('always hits something standing on top of you', () => {
    expect(inCone(0, 0, 1, 0.1, -0.1, 2, 0.1)).toBe(true);
  });
});

describe('MeleeState', () => {
  it('chains punch1 -> punch2 -> punch3 then restarts', () => {
    const m = new MeleeState();
    const kinds: string[] = [];
    for (let i = 0; i < 4; i++) {
      kinds.push(m.start('punch', 100)!.kind);
      expect(swing(m)).toBe(kinds[i]);
    }
    expect(kinds).toEqual(['punch1', 'punch2', 'punch3', 'punch1']);
  });
  it('the combo lapses if you wait too long', () => {
    const m = new MeleeState();
    m.start('punch', 100);
    swing(m);
    m.update(COMBO_WINDOW + 0.1);
    expect(m.start('punch', 100)!.kind).toBe('punch1');
  });
  it('cannot start while busy and lands exactly once', () => {
    const m = new MeleeState();
    m.start('kick', 100);
    expect(m.start('punch', 100)).toBeNull();
    let hits = 0;
    for (let i = 0; i < 200; i++) if (m.update(0.01)) hits++;
    expect(hits).toBe(1);
    expect(m.busy).toBe(false);
  });
  it('kick and heavy have their own specs; heavy hits hardest and slowest', () => {
    const m = new MeleeState();
    expect(m.start('kick', 100)).toBe(ATTACKS.kick);
    swing(m);
    expect(m.start('heavy', 100)).toBe(ATTACKS.heavy);
    expect(ATTACKS.heavy.damage).toBeGreaterThan(ATTACKS.punch3.damage);
    expect(ATTACKS.heavy.total).toBeGreaterThan(ATTACKS.kick.total);
  });
  it('needs stamina and does not advance the combo when too tired', () => {
    const m = new MeleeState();
    expect(m.start('heavy', ATTACKS.heavy.stamina - 1)).toBeNull();
    expect(m.start('punch', 0)).toBeNull();
    expect(m.start('punch', 100)!.kind).toBe('punch1');
  });
  it('reset clears everything', () => {
    const m = new MeleeState();
    m.start('punch', 100);
    m.reset();
    expect(m.busy).toBe(false);
    expect(m.nextCombo).toBe(0);
  });
});
