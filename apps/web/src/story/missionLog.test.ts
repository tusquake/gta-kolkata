import { describe, expect, it } from 'vitest';
import { ALL_MISSIONS } from '../missions/catalog';
import { MissionRunner } from '../missions/runner';
import {
  buildMissionLog,
  groupKeyOf,
  lockReason,
  statusOf,
  trackedWaypoint,
  type LogSource,
} from './missionLog';
import { NIGHT_GATE_MISSION, NIGHT_MISSIONS } from './nightCity';

describe('mission log model', () => {
  const runner = new MissionRunner(ALL_MISSIONS);

  it('lists every mission exactly once, arcs before side missions', () => {
    const log = buildMissionLog(ALL_MISSIONS, runner);
    const ids = log.groups.flatMap((g) => g.entries.map((e) => e.id));
    expect(ids).toHaveLength(ALL_MISSIONS.length);
    expect(new Set(ids).size).toBe(ALL_MISSIONS.length);
    expect(log.total).toBe(ALL_MISSIONS.length);
    const kinds = log.groups.map((g) => g.kind);
    expect(kinds.indexOf('side')).toBeGreaterThan(kinds.lastIndexOf('arc'));
    expect(log.groups[0]!.subtitle).toMatch(/^Arc 1/);
    expect(log.groups.filter((g) => g.subtitle.startsWith('Arc 2'))).toHaveLength(4);
    for (const g of log.groups) expect(g.total).toBe(g.entries.length);
  });

  it('groups arc 1 into fours and side missions by category', () => {
    const arc1 = ALL_MISSIONS.filter((m) => m.chapter);
    const keys = new Set(arc1.map((m) => groupKeyOf(m).id));
    expect(keys.size).toBe(4);
    expect(groupKeyOf(ALL_MISSIONS.find((m) => m.id === 'taxi-delivery')!).id).toBe('side:classic');
    expect(groupKeyOf(ALL_MISSIONS.find((m) => m.id === 'taxi-college-street')!).id).toBe(
      'side:taxi',
    );
  });

  it('reports statuses, lock reasons and percentage', () => {
    const r = new MissionRunner(ALL_MISSIONS);
    const first = NIGHT_MISSIONS[0]!;
    expect(statusOf(r, first.id)).toBe('locked');
    expect(lockReason(first, ALL_MISSIONS, r)).toMatch(/Complete .* first/);
    expect(lockReason(first, ALL_MISSIONS, r)).toContain('Ghore Pherar Golpo 2/16');
    expect(lockReason(NIGHT_MISSIONS[1]!, ALL_MISSIONS, r)).toContain('Raater Shohor');
    let log = buildMissionLog(ALL_MISSIONS, r);
    expect(log.done).toBe(0);
    expect(log.percent).toBe(0);
    const entry = (id: string) =>
      buildMissionLog(ALL_MISSIONS, r)
        .groups.flatMap((g) => g.entries)
        .find((e) => e.id === id)!;
    expect(entry('taxi-delivery').status).toBe('available');
    expect(entry(first.id).lockReason).not.toBeNull();
    expect(entry('taxi-delivery').lockReason).toBeNull();

    r.start('taxi-delivery');
    expect(entry('taxi-delivery').status).toBe('active');
    r.abort();
    r.completed.add('taxi-delivery');
    r.completed.add('story-arrival');
    r.completed.add(NIGHT_GATE_MISSION);
    expect(entry('taxi-delivery').status).toBe('done');
    expect(entry(first.id).status).toBe('available');
    expect(entry(first.id).protagonist).toBe(first.protagonist);
    log = buildMissionLog(ALL_MISSIONS, r);
    expect(log.done).toBe(3);
    expect(log.percent).toBe(Math.floor((3 / ALL_MISSIONS.length) * 100));
  });

  it('treats a failed mission as available again and works on a fake source', () => {
    const src: LogSource = { status: (id) => (id === 'howrah-race' ? 'failed' : 'locked') };
    const e = buildMissionLog(ALL_MISSIONS, src)
      .groups.flatMap((g) => g.entries)
      .find((x) => x.id === 'howrah-race')!;
    expect(e.status).toBe('available');
    expect(e.failed).toBe(true);
  });

  it('tracks the start, then the live objective, of a mission', () => {
    const def = ALL_MISSIONS.find((m) => m.id === 'taxi-delivery')!;
    const none = { def: null, step: null, remaining: [] };
    expect(trackedWaypoint(def, none, { x: 0, z: 0 })).toEqual(def.start);
    const step = def.steps[1]!;
    expect(trackedWaypoint(def, { def, step, remaining: [] }, { x: 0, z: 0 })).toEqual({
      x: step.target!.x,
      z: step.target!.z,
    });
    const col = ALL_MISSIONS.find((m) => m.id === 'landmark-collect')!;
    const pts = [
      { x: 50, z: 0 },
      { x: 5, z: 0 },
    ];
    expect(
      trackedWaypoint(col, { def: col, step: col.steps[0]!, remaining: pts }, { x: 0, z: 0 }),
    ).toEqual({ x: 5, z: 0 });
    // another mission running: fall back to this mission's start
    expect(trackedWaypoint(col, { def, step, remaining: [] }, { x: 0, z: 0 })).toEqual(col.start);
  });
});
