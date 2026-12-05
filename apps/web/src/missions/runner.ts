/**
 * Mission state machine (pure logic, no rendering). The game feeds it a context every frame and
 * it advances steps, tracks the timer and reports start / step / complete / fail events.
 */
export type StepKind = 'goto' | 'collect' | 'chase' | 'dwell' | 'timer' | 'event';

export interface Target {
  x: number;
  z: number;
  r: number;
}

export interface Step {
  id: string;
  text: string;
  kind: StepKind;
  /** goto / dwell: the place to reach or stay in. */
  target?: Target;
  /** collect: the items to pick up (any order). */
  points?: { x: number; z: number }[];
  /** collect radius. */
  radius?: number;
  /** goto / dwell: player must be in this vehicle type (e.g. 'taxi'). */
  vehicle?: string;
  /** dwell / timer / chase: seconds to hold. */
  seconds?: number;
  /** event: the game event id that completes the step (see MissionRunner.fire), e.g. 'photo:victoria-memorial'. */
  event?: string;
  /** event: how many times it must fire (default 1). */
  count?: number;
  /** Optional Bengali text for the objective line. */
  textBn?: string;
}

export interface MissionDef {
  id: string;
  title: string;
  /** Bengali name (shown with the English one as a subtitle). */
  titleBn?: string;
  blurb: string;
  /** Grouping for menus and achievements: 'taxi', 'delivery', 'photo', 'minigame', 'story', ... */
  category?: string;
  /** Ids of missions that must be completed first. */
  requires?: string[];
  /** Events that fail the mission as soon as they fire (e.g. 'fragile:broken'). */
  failEvents?: string[];
  /** Story missions form the main storyline (chapter id from the story data). */
  chapter?: string;
  /** Second storyline ("Raater Shohor"): arc id, chapter id within the arc, and who you play. */
  arc?: string;
  arcChapter?: string;
  protagonist?: string;
  start: { x: number; z: number };
  reward: number;
  timeLimit?: number;
  /** Jump the clock to this hour when the mission starts (night events). */
  setHour?: number;
  steps: Step[];
}

export type MissionStatus = 'locked' | 'available' | 'active' | 'completed' | 'failed';

export interface MissionContext {
  dt: number;
  player: { x: number; z: number; vehicle: string | null };
  /** Distance to the chase target, or null when there is none. */
  chaseDistance: number | null;
}

export interface MissionEvents {
  onStart?: (def: MissionDef) => void;
  onStepDone?: (def: MissionDef, step: Step, index: number) => void;
  onComplete?: (def: MissionDef, reward: number) => void;
  onFail?: (def: MissionDef, reason: string) => void;
}

export interface MissionSave {
  completed: string[];
  collected: string[];
  current: string | null;
}

const CHASE_RANGE = 6;

export class MissionRunner {
  readonly completed = new Set<string>();
  readonly failed = new Set<string>();
  /** Keys of collected items, `${missionId}:${stepId}:${index}`. */
  readonly collected = new Set<string>();
  active: MissionDef | null = null;
  stepIndex = 0;
  elapsed = 0;
  private hold = 0;
  /** Events fired since the mission started (id -> count). */
  private readonly seen = new Map<string, number>();

  constructor(
    readonly defs: MissionDef[],
    private readonly events: MissionEvents = {},
  ) {}

  status(id: string): MissionStatus {
    if (this.active?.id === id) return 'active';
    if (this.completed.has(id)) return 'completed';
    if (this.failed.has(id)) return 'failed';
    return this.unlocked(id) ? 'available' : 'locked';
  }

  /** True when every prerequisite mission has been completed. */
  unlocked(id: string): boolean {
    const def = this.defs.find((d) => d.id === id);
    return !!def && (def.requires ?? []).every((r) => this.completed.has(r));
  }

  /**
   * Game systems report things that happened ('photo:victoria-memorial', 'ate:rosogolla',
   * 'minigame:carrom:win', 'delivered:idol', ...). Counts only while a mission is active.
   */
  fire(event: string): void {
    const def = this.active;
    if (!def) return;
    this.seen.set(event, (this.seen.get(event) ?? 0) + 1);
    if (def.failEvents?.includes(event)) this.fail(`Event: ${event}`);
  }

  /** How many times an event has fired during the current mission. */
  eventCount(event: string): number {
    return this.seen.get(event) ?? 0;
  }

  get step(): Step | null {
    return this.active?.steps[this.stepIndex] ?? null;
  }

  /** Seconds left, or null when there's no limit. */
  get remaining(): number | null {
    return this.active?.timeLimit !== undefined
      ? Math.max(0, this.active.timeLimit - this.elapsed)
      : null;
  }

  /** Progress through the current dwell/chase/timer step, 0..1. */
  get holdProgress(): number {
    const s = this.step;
    const need = s?.seconds ?? 0;
    return need > 0 ? Math.min(1, this.hold / need) : 0;
  }

  start(id: string): boolean {
    const def = this.defs.find((d) => d.id === id);
    if (!def || this.active || !this.unlocked(id)) return false;
    this.active = def;
    this.seen.clear();
    this.stepIndex = 0;
    this.elapsed = 0;
    this.hold = 0;
    this.failed.delete(id);
    // Restarting a collect mission starts the collection afresh.
    for (const k of [...this.collected]) if (k.startsWith(`${id}:`)) this.collected.delete(k);
    this.events.onStart?.(def);
    return true;
  }

  abort(): void {
    this.active = null;
  }

  fail(reason: string): void {
    const def = this.active;
    if (!def) return;
    this.active = null;
    this.failed.add(def.id);
    this.events.onFail?.(def, reason);
  }

  /** Points of the current collect step that haven't been picked up yet. */
  remainingPoints(): { x: number; z: number; index: number }[] {
    const def = this.active;
    const step = this.step;
    if (!def || !step || step.kind !== 'collect' || !step.points) return [];
    return step.points
      .map((p, index) => ({ ...p, index }))
      .filter((p) => !this.collected.has(`${def.id}:${step.id}:${p.index}`));
  }

  update(ctx: MissionContext): void {
    const def = this.active;
    const step = this.step;
    if (!def || !step) return;
    this.elapsed += ctx.dt;
    if (def.timeLimit !== undefined && this.elapsed > def.timeLimit) {
      this.fail('Time ran out');
      return;
    }

    const { player } = ctx;
    const inTarget = (t: Target) => Math.hypot(player.x - t.x, player.z - t.z) < t.r;
    const vehicleOk = !step.vehicle || player.vehicle === step.vehicle;
    let done = false;

    switch (step.kind) {
      case 'goto':
        done = !!step.target && vehicleOk && inTarget(step.target);
        break;
      case 'dwell':
        if (step.target && vehicleOk && inTarget(step.target)) this.hold += ctx.dt;
        else this.hold = Math.max(0, this.hold - ctx.dt);
        done = this.hold >= (step.seconds ?? 1);
        break;
      case 'event':
        done = this.eventCount(step.event ?? '') >= (step.count ?? 1);
        break;
      case 'timer':
        this.hold += ctx.dt;
        done = this.hold >= (step.seconds ?? 1);
        break;
      case 'chase':
        if (ctx.chaseDistance !== null && ctx.chaseDistance < CHASE_RANGE) this.hold += ctx.dt;
        else this.hold = Math.max(0, this.hold - ctx.dt * 0.5);
        done = this.hold >= (step.seconds ?? 3);
        break;
      case 'collect':
        for (const p of this.remainingPoints()) {
          if (Math.hypot(player.x - p.x, player.z - p.z) < (step.radius ?? 4)) {
            this.collected.add(`${def.id}:${step.id}:${p.index}`);
          }
        }
        done = this.remainingPoints().length === 0;
        break;
    }

    if (done) this.advance();
  }

  private advance(): void {
    const def = this.active!;
    const step = this.step!;
    this.events.onStepDone?.(def, step, this.stepIndex);
    this.stepIndex++;
    this.hold = 0;
    if (this.stepIndex >= def.steps.length) {
      const repeat = this.completed.has(def.id);
      this.completed.add(def.id);
      this.active = null;
      this.events.onComplete?.(def, repeat ? Math.round(def.reward / 2) : def.reward);
    }
  }

  serialize(): MissionSave {
    return {
      completed: [...this.completed],
      collected: [...this.collected],
      current: this.active?.id ?? null,
    };
  }

  /** Restores progress. A mission that was in progress simply becomes available again. */
  restore(save: { completed: string[]; collected: string[] }): void {
    this.completed.clear();
    save.completed.forEach((id) => this.defs.some((d) => d.id === id) && this.completed.add(id));
    this.collected.clear();
    this.active = null;
  }
}
