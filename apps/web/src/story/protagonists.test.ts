import { describe, expect, it } from 'vitest';
import { NIGHT_MISSIONS } from './nightCity';
import { PROTAGONISTS, ProtagonistState, otherProtagonist, protagonistById } from './protagonists';

describe('protagonists', () => {
  it('has two distinct characters with looks and homes', () => {
    expect(PROTAGONISTS.map((p) => p.id)).toEqual(['rudra', 'mithu']);
    const [a, b] = PROTAGONISTS;
    expect(a!.look.top).not.toBe(b!.look.top);
    for (const p of PROTAGONISTS) {
      expect(p.bengali).toMatch(/[ঀ-৿]/);
      expect(Math.abs(p.home.x) < 430 && Math.abs(p.home.z) < 430).toBe(true);
    }
    expect(otherProtagonist('rudra')).toBe('mithu');
    expect(protagonistById('nobody')).toBeNull();
  });

  it('starts as nobody and takes on the protagonist of each mission', () => {
    const s = new ProtagonistState();
    expect(s.active).toBeNull();
    expect(s.syncToMission({})).toBeUndefined();
    expect(s.syncToMission(NIGHT_MISSIONS[0]!)?.id).toBe(NIGHT_MISSIONS[0]!.protagonist);
    expect(s.syncToMission(NIGHT_MISSIONS[0]!)).toBeUndefined(); // already them
    expect(s.syncToMission(NIGHT_MISSIONS[1]!)?.id).toBe(NIGHT_MISSIONS[1]!.protagonist);
    expect(s.syncToMission({ protagonist: 'ghost' })).toBeUndefined();
    expect(s.syncToMission({})).toBeUndefined(); // untagged missions leave the outfit alone
    expect(s.active).toBe(NIGHT_MISSIONS[1]!.protagonist);
  });

  it('switches (and teleports home) only between missions', () => {
    const s = new ProtagonistState();
    const busy = s.switchTo('rudra', true);
    expect(busy.ok).toBe(false);
    expect(busy.reason).toMatch(/mission/i);
    expect(s.active).toBeNull();
    const r = s.switchTo('rudra', false);
    expect(r.ok).toBe(true);
    expect(r.teleportTo).toEqual(protagonistById('rudra')!.home);
    expect(s.active).toBe('rudra');
    expect(s.switchTo('rudra', false).ok).toBe(false); // already them
    expect(s.switchTo('mithu', true).ok).toBe(false);
    expect(s.switchTo('mithu', false).teleportTo).toEqual(protagonistById('mithu')!.home);
    s.reset();
    expect(s.active).toBeNull();
  });
});
