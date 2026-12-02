import { CanvasGame, type ButtonSpec } from './base';
import {
  BASE_Y,
  BOARD,
  CarromLogic,
  COIN_R,
  POCKET_R,
  STRIKER_R,
  TIME_LIMIT,
  WIN_SCORE,
} from './carromLogic';
import { clamp } from './common';
import { bar, bi, circle, COLORS, rrect, text } from './draw';
import type { Bilingual, MiniGameResult } from './types';

const OX = 130;
const OY = 10;

export class CarromGame extends CanvasGame {
  readonly id = 'carrom';
  readonly title: Bilingual = { bn: 'ক্যারম', en: 'Carrom' };
  readonly instructions: Bilingual = {
    bn: `স্ট্রাইকার টেনে ছেড়ে দিন (টাচ/মাউস), বা কিবোর্ডে: ←/→ সরান, A/D দিক, W/S জোর, স্পেস মারুন। ৯০ সেকেন্ডে ${WIN_SCORE} পয়েন্ট (রানি ৩, গুটি ১) বা বোর্ড সাফ করুন। স্ট্রাইকার পকেটে গেলে −১।`,
    en: `Drag back and release the striker (touch/mouse), or use the keyboard: Left/Right to slide, A/D to aim, W/S for power, Space to flick. Reach ${WIN_SCORE} points in 90 s (queen 3, coin 1) or clear the board. Pocketing the striker costs 1.`,
  };
  readonly logic = new CarromLogic();
  private final: MiniGameResult | null = null;
  private held = new Set<string>();
  private drag: { x: number; y: number } | null = null;

  get done(): boolean {
    return this.logic.done;
  }
  result(): MiniGameResult | null {
    if (!this.logic.done) return null;
    return (this.final ??= this.logic.summary());
  }
  protected buttons(): ButtonSpec[] {
    return [
      { label: { bn: '◀ সরান', en: 'Slide' }, code: 'ArrowLeft', hold: true },
      { label: { bn: 'সরান ▶', en: 'Slide' }, code: 'ArrowRight', hold: true },
      { label: { bn: 'বামে', en: 'Aim L' }, code: 'KeyA', hold: true },
      { label: { bn: 'ডানে', en: 'Aim R' }, code: 'KeyD', hold: true },
      { label: { bn: 'জোর +', en: 'Power +' }, code: 'KeyW', hold: true },
      { label: { bn: 'জোর −', en: 'Power −' }, code: 'KeyS', hold: true },
      { label: { bn: 'মারুন!', en: 'Flick!' }, code: 'Space' },
    ];
  }
  key(code: string, down: boolean): void {
    if (down) this.held.add(code);
    else this.held.delete(code);
    if (down && (code === 'Space' || code === 'Enter')) this.logic.flick();
  }
  pointer(x: number, y: number, type: 'down' | 'move' | 'up'): void {
    const l = this.logic;
    const bx = x - OX;
    const by = y - OY;
    if (l.phase !== 'place') return;
    if (type === 'down') {
      if (Math.hypot(bx - l.striker.x, by - l.striker.y) < 40) this.drag = { x: bx, y: by };
      else if (by > BASE_Y - 34 && by < BASE_Y + 34) l.moveStriker(bx);
    } else if (type === 'move' && this.drag) {
      this.drag = { x: bx, y: by };
      this.applyDrag();
    } else if (type === 'up' && this.drag) {
      this.applyDrag();
      const d = Math.hypot(this.drag.x - l.striker.x, this.drag.y - l.striker.y);
      this.drag = null;
      if (d > 14) l.flick();
    }
  }
  private applyDrag(): void {
    if (!this.drag) return;
    const s = this.logic.striker;
    const dx = s.x - this.drag.x;
    const dy = s.y - this.drag.y;
    this.logic.setAim(Math.atan2(dy, dx), Math.hypot(dx, dy) / 110);
  }

  protected step(dt: number): void {
    const l = this.logic;
    if (l.phase === 'place') {
      const h = this.held;
      if (h.has('ArrowLeft')) l.moveStriker(l.striker.x - 150 * dt);
      if (h.has('ArrowRight')) l.moveStriker(l.striker.x + 150 * dt);
      let a = l.aimAngle;
      let p = l.power;
      if (h.has('KeyA')) a -= 1.1 * dt;
      if (h.has('KeyD')) a += 1.1 * dt;
      if (h.has('KeyW')) p += 0.8 * dt;
      if (h.has('KeyS')) p -= 0.8 * dt;
      l.setAim(a, clamp(p, 0.05, 1));
    }
    l.update(dt);
  }

  protected render(ctx: CanvasRenderingContext2D): void {
    const l = this.logic;
    ctx.save();
    ctx.translate(OX, OY);
    rrect(ctx, -8, -8, BOARD + 16, BOARD + 16, 12, '#8a4b1f');
    ctx.fillStyle = '#f0d9a5';
    ctx.fillRect(0, 0, BOARD, BOARD);
    // Markings
    ctx.strokeStyle = '#7a4b25';
    ctx.lineWidth = 2;
    circle(ctx, BOARD / 2, BOARD / 2, 60, undefined, '#a8452a');
    circle(ctx, BOARD / 2, BOARD / 2, 6, '#a8452a');
    ctx.strokeRect(46, 46, BOARD - 92, BOARD - 92);
    ctx.beginPath();
    ctx.moveTo(60, BASE_Y);
    ctx.lineTo(BOARD - 60, BASE_Y);
    ctx.stroke();
    for (const [px, py] of [
      [0, 0],
      [BOARD, 0],
      [0, BOARD],
      [BOARD, BOARD],
    ] as const)
      circle(ctx, px, py, POCKET_R, '#1a1a1a');
    for (const c of l.coins) {
      if (!c.alive) continue;
      const col = c.kind === 'queen' ? '#d6322c' : c.kind === 'white' ? '#fbfbf5' : '#2b2b2b';
      circle(ctx, c.x, c.y, COIN_R, col, 'rgba(0,0,0,0.5)', 1.5);
    }
    const s = l.striker;
    circle(ctx, s.x, s.y, STRIKER_R, l.placeBlocked() ? '#ff9b94' : '#4aa3ff', '#123', 2);
    if (l.phase === 'place') {
      const len = 40 + l.power * 90;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(l.aimAngle) * len, s.y + Math.sin(l.aimAngle) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    // Side panels
    rrect(ctx, 8, 12, 108, 130, 10, 'rgba(0,0,0,0.45)');
    bi(ctx, { bn: 'পয়েন্ট', en: 'Points' }, 62, 34, 13);
    text(ctx, `${l.score}/${WIN_SCORE}`, 62, 78, 28, COLORS.accent, 'center', true);
    bi(ctx, { bn: 'সময়', en: 'Time' }, 62, 108, 12);
    bar(ctx, 18, 128, 88, 8, l.timeLeft / TIME_LIMIT, l.timeLeft < 15 ? COLORS.bad : COLORS.good);
    rrect(ctx, 524, 12, 108, 60, 10, 'rgba(0,0,0,0.45)');
    text(ctx, `শট · Shots ${l.shots}`, 578, 30, 12, COLORS.ink, 'center');
    text(ctx, `গুটি · Left ${l.remaining}`, 578, 54, 12, COLORS.ink, 'center');
    const msg: Record<string, Bilingual> = {
      pocket: { bn: 'পকেট!', en: 'Pocketed!' },
      foul: { bn: 'ফাউল! −১', en: 'Foul! -1' },
    };
    if (l.phase === 'place' && msg[l.lastEvent])
      bi(ctx, msg[l.lastEvent]!, 578, 120, 16, l.lastEvent === 'foul' ? COLORS.bad : COLORS.good);
  }
}
