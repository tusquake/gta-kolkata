import '../ui/fonts';
import './minigames.css';
import { BENGALI_FONT } from '../ui/fonts';
import type { MiniGame, MiniGameHost, MiniGameResult } from './types';

const QUIT: MiniGameResult = {
  won: false,
  score: 0,
  reward: 0,
  message: { bn: 'খেলা ছেড়ে দিলে', en: 'You left the game' },
};

const GAME_KEYS = new Set([
  'Space',
  'Enter',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Backspace',
  'Tab',
]);

/** Full-screen overlay that runs a single mini-game: instructions -> play -> result -> Continue. */
export class DomMiniGameHost implements MiniGameHost {
  private current: { game: MiniGame; finish: (r: MiniGameResult) => void } | null = null;

  constructor(private readonly parent: HTMLElement = document.body) {}

  get active(): boolean {
    return this.current !== null;
  }

  cancel(): void {
    this.current?.finish(QUIT);
  }

  play(game: MiniGame): Promise<MiniGameResult> {
    this.cancel();
    return new Promise<MiniGameResult>((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'mg-overlay';
      overlay.style.fontFamily = BENGALI_FONT;
      overlay.innerHTML = `
        <div class="mg-top">
          <h2>${game.title.bn}<small>${game.title.en}</small></h2>
          <button class="mg-quit" type="button" data-a="quit">✕ বন্ধ করুন · Quit (Esc)</button>
        </div>
        <div class="mg-body"></div>`;
      const body = overlay.querySelector<HTMLElement>('.mg-body')!;
      this.parent.appendChild(overlay);

      let raf = 0;
      let running = false;
      let ended = false;
      let last = 0;
      let shown: MiniGameResult | null = null;

      const onKey = (e: KeyboardEvent): void => {
        if (e.code === 'Escape') {
          e.stopPropagation();
          e.preventDefault();
          if (e.type === 'keydown') finish(shown ?? QUIT);
          return;
        }
        e.stopPropagation();
        if (GAME_KEYS.has(e.code)) e.preventDefault();
        if (!running) {
          if (e.type === 'keydown' && (e.code === 'Enter' || e.code === 'Space')) {
            if (shown) finish(shown);
            else startBtn?.click();
          }
          return;
        }
        if (e.type === 'keydown' && e.repeat) return;
        game.key(e.code, e.type === 'keydown');
      };
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('keyup', onKey, true);

      const finish = (r: MiniGameResult): void => {
        if (ended) return;
        ended = true;
        cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('keyup', onKey, true);
        game.dispose();
        overlay.remove();
        this.current = null;
        resolve(r);
      };
      this.current = { game, finish };
      overlay.querySelector('[data-a="quit"]')!.addEventListener('click', () => finish(QUIT));

      const ins = game.instructions;
      const card = document.createElement('div');
      card.className = 'mg-card';
      card.innerHTML = `
        <h3>${game.title.bn}</h3>
        <p class="en">${game.title.en}</p>
        <p>${ins?.bn ?? ''}</p><p class="en">${ins?.en ?? ''}</p>
        <button class="mg-primary" type="button" data-a="start">শুরু করুন · Start</button>`;
      body.appendChild(card);
      const startBtn = card.querySelector<HTMLButtonElement>('[data-a="start"]');

      const showResult = (r: MiniGameResult): void => {
        const rc = document.createElement('div');
        rc.className = 'mg-card';
        rc.style.position = 'absolute';
        rc.innerHTML = `
          <h3>${r.won ? 'দারুণ! · Well played!' : 'আবার চেষ্টা · Try again'}</h3>
          <p>${r.message.bn}</p><p class="en">${r.message.en}</p>
          <p class="stat">স্কোর · Score ${r.score} &nbsp; ₹${r.reward}</p>
          <button class="mg-primary" type="button" data-a="continue">এগিয়ে চলুন · Continue</button>`;
        body.appendChild(rc);
        const btn = rc.querySelector<HTMLButtonElement>('[data-a="continue"]')!;
        btn.addEventListener('click', () => finish(r));
        running = false;
        shown = r;
        card.remove();
      };

      const loop = (now: number): void => {
        if (ended) return;
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        game.update(dt);
        if (game.done) {
          const r = game.result();
          if (r) {
            showResult(r);
            return;
          }
        }
        raf = requestAnimationFrame(loop);
      };

      startBtn?.addEventListener('click', () => {
        if (running || ended) return;
        running = true;
        card.remove();
        game.start(body);
        last = performance.now();
        raf = requestAnimationFrame(loop);
      });
    });
  }
}

let shared: DomMiniGameHost | null = null;
/** Lazily created host attached to document.body. */
export function getMiniGameHost(): DomMiniGameHost {
  shared ??= new DomMiniGameHost();
  return shared;
}
