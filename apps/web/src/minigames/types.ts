/** Shared mini-game contracts. Logic classes stay pure; views are thin canvas/DOM overlays. */

export type Rng = () => number;

export interface Bilingual {
  bn: string;
  en: string;
}

export interface MiniGameResult {
  won: boolean;
  score: number;
  /** Rupees awarded to the player. */
  reward: number;
  message: Bilingual;
}

export interface MiniGame {
  readonly id: string;
  readonly title: Bilingual;
  /** Shown in the host's instruction panel before the game starts. */
  readonly instructions?: Bilingual;
  start(root: HTMLElement): void;
  /** Called every frame with the elapsed seconds; games step a fixed 1/60 s internally. */
  update(dt: number): void;
  /** `code` is a KeyboardEvent.code (or a virtual code sent by on-screen buttons). */
  key(code: string, down: boolean): void;
  /** Coordinates are in the game's logical canvas space (640x400). */
  pointer?(x: number, y: number, type: 'down' | 'move' | 'up'): void;
  readonly done: boolean;
  result(): MiniGameResult | null;
  dispose(): void;
}

export interface MiniGameHost {
  /** Mounts one game in a full-screen overlay; resolves when the player continues or quits. */
  play(game: MiniGame): Promise<MiniGameResult>;
  readonly active: boolean;
  /** Abort the running game (counts as a quit). */
  cancel(): void;
}

export interface MiniGameInfo {
  id: string;
  title: Bilingual;
  description: Bilingual;
  /** Recommended reward range in rupees [min, max] for a won game. */
  reward: readonly [number, number];
}
