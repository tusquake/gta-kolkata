import { describe, expect, it } from 'vitest';
import { MISSIONS } from './defs';
import { MissionRunner, type MissionContext, type MissionDef } from './runner';

const ctx = (
  x: number,
  z: number,
  vehicle: string | null = null,
  chase: number | null = null,
  dt = 0.1,
): MissionContext => ({
  dt,
  player: { x, z, vehicle },
  chaseDistance: chase,
});

const demo: MissionDef = {
  id: 'demo',
  title: 'Demo',
  blurb: '',
  start: { x: 0, z: 0 },
  reward: 100,
  timeLimit: 10,
  steps: [
    { id: 'a', text: 'A', kind: 'goto', target: { x: 10, z: 0, r: 3 }, vehicle: 'taxi' },
    { id: 'b', text: 'B', kind: 'dwell', target: { x: 10, z: 0, r: 3 }, seconds: 1 },
    {
      id: 'c',
      text: 'C',
      kind: 'collect',
      radius: 2,
      points: [
        { x: 0, z: 5 },
        { x: 5, z: 5 },
      ],
    },
  ],
};

describe('MissionRunner', () => {
  it('runs steps in order and pays the reward once complete', () => {
    const events: string[] = [];
    const r = new MissionRunner([demo], {
      onStart: () => events.push('start'),
      onStepDone: (_d, s) => events.push(`step:${s.id}`),
      onComplete: (_d, reward) => events.push(`done:${reward}`),
    });
    expect(r.start('demo')).toBe(true);
    r.update(ctx(10, 0, 'taxi'));
    expect(r.step?.id).toBe('b');
    for (let i = 0; i < 11; i++) r.update(ctx(10, 0));
    expect(r.step?.id).toBe('c');
    r.update(ctx(0, 5));
    expect(r.remainingPoints()).toHaveLength(1);
    r.update(ctx(5, 5));
    expect(events).toEqual(['start', 'step:a', 'step:b', 'step:c', 'done:100']);
    expect(r.status('demo')).toBe('completed');
    expect(r.active).toBeNull();
  });

  it('requires the right vehicle for goto steps', () => {
    const r = new MissionRunner([demo]);
    r.start('demo');
    r.update(ctx(10, 0, null));
    expect(r.step?.id).toBe('a');
    r.update(ctx(10, 0, 'bus'));
    expect(r.step?.id).toBe('a');
    r.update(ctx(10, 0, 'taxi'));
    expect(r.step?.id).toBe('b');
  });

  it('fails when the time limit expires and can be retried', () => {
    let reason = '';
    const r = new MissionRunner([demo], { onFail: (_d, why) => (reason = why) });
    r.start('demo');
    for (let i = 0; i < 120; i++) r.update(ctx(100, 100));
    expect(reason).toBe('Time ran out');
    expect(r.status('demo')).toBe('failed');
    expect(r.start('demo')).toBe(true);
  });

  it('refuses to start a second mission while one is active, and unknown ids', () => {
    const r = new MissionRunner(MISSIONS);
    expect(r.start('nope')).toBe(false);
    expect(r.start('howrah-race')).toBe(true);
    expect(r.start('taxi-delivery')).toBe(false);
  });

  it('chase needs sustained closeness', () => {
    const chase = MISSIONS.find((m) => m.id === 'runaway-auto')!;
    const r = new MissionRunner([chase]);
    r.start('runaway-auto');
    r.update(ctx(100, 190));
    expect(r.step?.id).toBe('chase');
    for (let i = 0; i < 20; i++) r.update(ctx(0, 0, null, 30));
    expect(r.active).not.toBeNull();
    for (let i = 0; i < 40; i++) r.update(ctx(0, 0, null, 4));
    expect(r.status('runaway-auto')).toBe('completed');
  });

  it('pays half on a replay and round-trips through save/restore', () => {
    let paid = 0;
    const solo: MissionDef = {
      ...demo,
      id: 'solo',
      timeLimit: undefined,
      steps: [{ id: 'g', text: '', kind: 'goto', target: { x: 0, z: 0, r: 5 } }],
    };
    const r = new MissionRunner([solo], { onComplete: (_d, p) => (paid = p) });
    r.start('solo');
    r.update(ctx(0, 0));
    expect(paid).toBe(100);
    r.start('solo');
    r.update(ctx(0, 0));
    expect(paid).toBe(50);
    const saved = r.serialize();
    const r2 = new MissionRunner([solo]);
    r2.restore(saved);
    expect(r2.status('solo')).toBe('completed');
    r2.restore({ completed: ['ghost'], collected: [] });
    expect(r2.completed.size).toBe(0);
  });

  it('event steps complete when the game fires the event enough times', () => {
    const def: MissionDef = {
      ...demo,
      id: 'ev',
      timeLimit: undefined,
      steps: [
        { id: 'photo', text: 'Photograph it', kind: 'event', event: 'photo:victoria', count: 2 },
      ],
    };
    const r = new MissionRunner([def]);
    r.fire('photo:victoria'); // not active yet: ignored
    r.start('ev');
    r.update(ctx(0, 0));
    expect(r.active).not.toBeNull();
    r.fire('photo:victoria');
    r.update(ctx(0, 0));
    expect(r.active).not.toBeNull();
    r.fire('photo:victoria');
    r.update(ctx(0, 0));
    expect(r.status('ev')).toBe('completed');
  });

  it('fail events end the mission', () => {
    let why = '';
    const def: MissionDef = {
      ...demo,
      id: 'fragile',
      timeLimit: undefined,
      failEvents: ['fragile:broken'],
      steps: [{ id: 'g', text: '', kind: 'goto', target: { x: 50, z: 50, r: 3 } }],
    };
    const r = new MissionRunner([def], { onFail: (_d, reason) => (why = reason) });
    r.start('fragile');
    r.fire('fragile:broken');
    expect(r.status('fragile')).toBe('failed');
    expect(why).toContain('fragile:broken');
  });

  it('missions with prerequisites stay locked until those are completed', () => {
    const a: MissionDef = {
      ...demo,
      id: 'a',
      timeLimit: undefined,
      steps: [{ id: 's', text: '', kind: 'goto', target: { x: 0, z: 0, r: 5 } }],
    };
    const b: MissionDef = { ...a, id: 'b', requires: ['a'] };
    const r = new MissionRunner([a, b]);
    expect(r.status('b')).toBe('locked');
    expect(r.start('b')).toBe(false);
    r.start('a');
    r.update(ctx(0, 0));
    expect(r.status('b')).toBe('available');
    expect(r.start('b')).toBe(true);
  });

  it('every shipped mission has steps with targets or points', () => {
    for (const m of MISSIONS) {
      expect(m.steps.length).toBeGreaterThan(0);
      for (const s of m.steps) {
        if (s.kind === 'goto' || s.kind === 'dwell') expect(s.target).toBeDefined();
        if (s.kind === 'collect') expect(s.points?.length).toBeGreaterThan(0);
      }
    }
  });
});
