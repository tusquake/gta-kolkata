/** Minimal in-memory AudioContext for unit tests (no sound, records what was scheduled). */

export class FakeParam {
  value: number;
  events: { type: string; value: number; time: number }[] = [];
  constructor(v = 0) {
    this.value = v;
  }
  setValueAtTime(v: number, time: number): this {
    this.value = v;
    this.events.push({ type: 'set', value: v, time });
    return this;
  }
  linearRampToValueAtTime(v: number, time: number): this {
    this.value = v;
    this.events.push({ type: 'linear', value: v, time });
    return this;
  }
  exponentialRampToValueAtTime(v: number, time: number): this {
    this.value = v;
    this.events.push({ type: 'exp', value: v, time });
    return this;
  }
  setTargetAtTime(v: number, time: number): this {
    this.value = v;
    this.events.push({ type: 'target', value: v, time });
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

export class FakeNode {
  connections: FakeNode[] = [];
  disconnected = false;
  constructor(
    readonly kind: string,
    readonly ctx: FakeAudioContext,
  ) {
    ctx.nodes.push(this);
  }
  connect<T extends FakeNode>(n: T): T {
    this.connections.push(n);
    return n;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

export class FakeGain extends FakeNode {
  gain = new FakeParam(1);
}

export class FakeOsc extends FakeNode {
  type = 'sine';
  frequency = new FakeParam(440);
  detune = new FakeParam(0);
  startTimes: number[] = [];
  stopTimes: number[] = [];
  start(t = 0): void {
    this.startTimes.push(t);
  }
  stop(t = 0): void {
    this.stopTimes.push(t);
  }
}

export class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam(350);
  Q = new FakeParam(1);
  gain = new FakeParam(0);
}

export class FakeCompressor extends FakeNode {
  threshold = new FakeParam(-24);
  knee = new FakeParam(30);
  ratio = new FakeParam(12);
  attack = new FakeParam(0.003);
  release = new FakeParam(0.25);
}

export class FakeBufferSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  startTimes: number[] = [];
  start(t = 0): void {
    this.startTimes.push(t);
  }
  stop(): void {}
}

export class FakeAudioContext {
  currentTime = 0;
  sampleRate = 8000;
  state = 'running';
  nodes: FakeNode[] = [];
  destination = new FakeNode('destination', this);

  createGain = (): FakeGain => new FakeGain('gain', this);
  createOscillator = (): FakeOsc => new FakeOsc('osc', this);
  createBiquadFilter = (): FakeFilter => new FakeFilter('filter', this);
  createDynamicsCompressor = (): FakeCompressor => new FakeCompressor('compressor', this);
  createBufferSource = (): FakeBufferSource => new FakeBufferSource('source', this);
  createBuffer = (_ch: number, length: number, rate: number) => ({
    length,
    sampleRate: rate,
    duration: length / rate,
    getChannelData: () => new Float32Array(length),
  });

  count(kind: string): number {
    return this.nodes.filter((n) => n.kind === kind).length;
  }
  of<T extends FakeNode>(kind: string): T[] {
    return this.nodes.filter((n) => n.kind === kind) as T[];
  }
  /** Use where the real API wants an AudioContext. */
  get asContext(): AudioContext {
    return this as unknown as AudioContext;
  }
}

export class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
}
