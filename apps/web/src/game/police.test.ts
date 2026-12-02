import { describe, expect, it } from 'vitest';
import { chaseControls } from './police';

const open = { ahead: 14, left: 14, right: 14 };

describe('chaseControls', () => {
  it('drives straight at a target dead ahead', () => {
    const c = chaseControls(0, { x: 0, z: 30 }, 5, open);
    expect(c.throttle).toBe(1);
    expect(Math.abs(c.steer)).toBeLessThan(0.01);
  });

  it('turns right (positive steer) for a target on the right and left for one on the left', () => {
    // Facing +z (heading 0): the driver's right is -x.
    expect(chaseControls(0, { x: -20, z: 20 }, 5, open).steer).toBeGreaterThan(0.3);
    expect(chaseControls(0, { x: 20, z: 20 }, 5, open).steer).toBeLessThan(-0.3);
  });

  it('eases off when the target is behind and brakes when close and fast', () => {
    expect(chaseControls(0, { x: 0, z: -30 }, 5, open).throttle).toBeLessThan(1);
    expect(chaseControls(0, { x: 0, z: 4 }, 15, open).throttle).toBeLessThan(0);
  });

  it('swerves away from a wall ahead towards the clearer side', () => {
    const c = chaseControls(0, { x: 0, z: 30 }, 8, { ahead: 3, left: 14, right: 2 });
    expect(c.steer).toBeLessThan(-0.3); // turn left (negative = left)
    expect(c.throttle).toBeLessThanOrEqual(0.2);
  });
});
