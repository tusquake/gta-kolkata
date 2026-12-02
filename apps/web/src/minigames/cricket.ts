import { CanvasGame, type ButtonSpec } from './base';
import { BALLS, CricketLogic, MAX_WICKETS, TARGET_RUNS } from './cricketLogic';
import { bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult, Rng } from './types';

const LABEL = {
  medium: { bn: 'সাধারণ বল', en: 'Medium' },
  fast: { bn: 'দ্রুত বল!', en: 'Fast!' },
  slow: { bn: 'ধীর বল', en: 'Slow' },
  yorker: { bn: 'ইয়র্কার!', en: 'Yorker!' },
  bouncer: { bn: 'বাউন্সার!', en: 'Bouncer!' },
  wide: { bn: 'ওয়াইড, ছেড়ে দিন', en: 'Wide, leave it' },
} as const;

export class CricketGame extends CanvasGame {
  readonly id = 'cricket';
  readonly title: Bilingual = { bn: 'গলি ক্রিকেট', en: 'Gully Cricket' };
  readonly instructions: Bilingual = {
    bn: 'স্পেস বা ট্যাপ করে ব্যাট চালান: বল ব্যাটের কাছে এলে ঠিক সময়ে! ২ ওভারে ২২ রান করুন। ওয়াইড বল ছেড়ে দিন। ২টি আউটে ইনিংস শেষ।',
    en: 'Press Space or tap to swing just as the ball reaches the bat. Score 22 runs in 2 overs. Leave wide balls alone. Two outs ends the innings.',
  };
  readonly logic: CricketLogic;
  private final: MiniGameResult | null = null;
  private swingAnim = 0;

  constructor(rng: Rng = Math.random) {
    super();
    this.logic = new CricketLogic(rng);
  }
  get done(): boolean {
    return this.logic.done;
  }
  result(): MiniGameResult | null {
    if (!this.logic.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return [{ label: { bn: 'ব্যাট চালান!', en: 'Swing!' }, code: 'Space' }];
  }
  key(code: string, down: boolean): void {
    if (down && (code === 'Space' || code === 'Enter')) this.doSwing();
  }
  pointer(_x: number, _y: number, type: 'down' | 'move' | 'up'): void {
    if (type === 'down') this.doSwing();
  }
  private doSwing(): void {
    if (this.logic.phase === 'bowl') this.swingAnim = 0.3;
    this.logic.swing();
  }
  protected step(dt: number): void {
    this.logic.update(dt);
    this.swingAnim = Math.max(0, this.swingAnim - dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    ctx.fillStyle = '#d98b5f'; // brick wall
    ctx.fillRect(0, 0, 640, 140);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 140; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9a66b'; // gully pitch
    ctx.fillRect(0, 140, 640, 260);
    ctx.fillStyle = '#b08a52';
    ctx.beginPath();
    ctx.moveTo(250, 140);
    ctx.lineTo(390, 140);
    ctx.lineTo(500, 400);
    ctx.lineTo(140, 400);
    ctx.fill();
    // Stumps on the wall
    ctx.fillStyle = '#fff';
    for (let i = -1; i <= 1; i++) ctx.fillRect(316 + i * 12, 80, 5, 60);
    // Bowler (small, far)
    circle(ctx, 320, 150, 8, '#e3b08a');
    rrect(ctx, 312, 158, 16, 24, 4, '#3a7bd5');
    // Ball
    if (l.phase === 'bowl') {
      const p = Math.min(1, l.t / l.arrive);
      const bx = 320 + (l.kind === 'wide' ? 90 * p : 0);
      const by = 170 + p * 190;
      const r = 5 + p * 10;
      circle(ctx, bx, by + 10, r * 0.8, 'rgba(0,0,0,0.2)');
      circle(ctx, bx, by - (l.kind === 'bouncer' ? Math.sin(p * Math.PI) * 60 : 0), r, '#d1342b');
    }
    // Batter
    const sw = this.swingAnim / 0.3;
    ctx.save();
    ctx.translate(300, 350);
    rrect(ctx, -16, -20, 32, 50, 8, '#ffffff');
    circle(ctx, 0, -34, 13, '#e3b08a');
    ctx.rotate(-1.4 + (1 - sw) * 0 + (sw > 0 ? (1 - sw) * 2.8 : 0));
    rrect(ctx, 6, -50, 12, 56, 4, '#d9b36b');
    ctx.restore();
    // Timing ring at the bat
    if (l.phase === 'bowl') {
      const p = l.t / l.arrive;
      ctx.lineWidth = 3;
      ctx.strokeStyle = Math.abs(p - 1) < 0.12 ? COLORS.good : 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(320, 360, 12 + Math.max(0, 1 - p) * 60, 0, Math.PI * 2);
      ctx.stroke();
      bi(ctx, LABEL[l.kind], 320, 24, 18, COLORS.accent, 'center', true);
    }
    if (l.phase === 'result' && l.last) {
      const r = l.last;
      let m: Bilingual = { bn: '', en: '' };
      let c: string = COLORS.ink;
      if (r.kind === 'runs')
        m =
          r.runs === 6
            ? { bn: 'ছক্কা! ৬ রান', en: 'SIX!' }
            : r.runs === 4
              ? { bn: 'চার! ৪ রান', en: 'FOUR!' }
              : { bn: `${r.runs} রান`, en: `${r.runs} run${r.runs > 1 ? 's' : ''}` };
      else if (r.kind === 'wide') m = { bn: 'ওয়াইড! +১', en: 'Wide! +1' };
      else if (r.kind === 'out') {
        m = { bn: 'আউট!', en: 'Out!' };
        c = COLORS.bad;
      } else m = { bn: 'ডট বল', en: 'Dot ball' };
      if (r.kind === 'runs') c = COLORS.good;
      bi(ctx, m, 320, 220, 30, c, 'center', true);
    }
    // Scoreboard
    rrect(ctx, 12, 10, 200, 62, 10, 'rgba(0,0,0,0.55)');
    text(ctx, `রান · Runs ${l.runs}/${TARGET_RUNS}`, 24, 28, 15, COLORS.accent, 'left', true);
    text(ctx, `বল · Balls ${l.balls}/${BALLS}  আউট · Out ${l.wickets}/${MAX_WICKETS}`, 24, 52, 12);
  }
}
