/** Four-bus mixer (music / ambience / voice / effects) with persisted volumes and master mute. */

export type BusName = 'music' | 'ambience' | 'voice' | 'effects';
export const BUS_NAMES: readonly BusName[] = ['music', 'ambience', 'voice', 'effects'];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const MIXER_STORAGE_KEY = 'gta-kolkata.audio.mixer.v1';
export const DEFAULT_VOLUMES: Readonly<Record<BusName, number>> = {
  music: 0.7,
  ambience: 0.8,
  voice: 1,
  effects: 0.9,
};
export const MASTER_LEVEL = 0.8;

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

/** localStorage when usable (it can throw in private windows), else null. */
export function safeStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class AudioMixer {
  private readonly volumes: Record<BusName, number> = { ...DEFAULT_VOLUMES };
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private readonly inputs = {} as Record<BusName, GainNode>;
  private readonly outputs = {} as Record<BusName, GainNode>;
  muted = false;

  constructor(private readonly storage: StorageLike | null = safeStorage()) {
    this.load();
  }

  getBusVolume(bus: BusName): number {
    return this.volumes[bus];
  }

  setBusVolume(bus: BusName, v: number): void {
    this.volumes[bus] = clamp01(v);
    this.applyBus(bus);
    this.save();
  }

  /** Flips master mute; returns the new state. */
  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(m ? 0 : MASTER_LEVEL, this.ctx.currentTime, 0.05);
  }

  /** Builds buses -> (music compressor) -> master -> limiter -> destination. */
  attach(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : MASTER_LEVEL;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    master.connect(limiter).connect(ctx.destination);
    this.master = master;
    for (const bus of BUS_NAMES) {
      const input = ctx.createGain();
      const out = ctx.createGain();
      if (bus === 'music') {
        // Gentle glue compression so layered instruments cannot pile up into clipping.
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -20;
        comp.knee.value = 12;
        comp.ratio.value = 4;
        comp.attack.value = 0.01;
        comp.release.value = 0.3;
        input.connect(comp).connect(out);
      } else {
        input.connect(out);
      }
      out.connect(master);
      this.inputs[bus] = input;
      this.outputs[bus] = out;
      out.gain.value = this.volumes[bus];
    }
  }

  get attached(): boolean {
    return this.ctx !== null;
  }

  /** Node sources should connect to. Throws before attach(). */
  bus(name: BusName): GainNode {
    const n = this.inputs[name];
    if (!n) throw new Error('mixer not attached');
    return n;
  }

  /** Current linear gain of a bus output (0 before attach). */
  busGain(name: BusName): number {
    return this.outputs[name]?.gain.value ?? 0;
  }

  private applyBus(bus: BusName): void {
    const out = this.outputs[bus];
    if (out && this.ctx) out.gain.setTargetAtTime(this.volumes[bus], this.ctx.currentTime, 0.05);
  }

  private load(): void {
    try {
      const raw = this.storage?.getItem(MIXER_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Partial<Record<BusName, unknown>>;
      for (const bus of BUS_NAMES) {
        const v = data[bus];
        if (typeof v === 'number' && Number.isFinite(v)) this.volumes[bus] = clamp01(v);
      }
    } catch {
      /* corrupt or blocked storage: keep defaults */
    }
  }

  private save(): void {
    try {
      this.storage?.setItem(MIXER_STORAGE_KEY, JSON.stringify(this.volumes));
    } catch {
      /* storage full or blocked */
    }
  }
}
