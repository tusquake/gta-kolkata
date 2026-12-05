import './style.css';
import { Game } from './core/game';
import { isWebGLAvailable, showFatal } from './core/webgl';
import { StatusPanel } from './ui/status';
import { registerServiceWorker } from './pwa/register';

const status = new StatusPanel();
registerServiceWorker();

// The status panel works even when WebGL doesn't, so API problems stay visible.
void status.pollHealth();

async function boot(): Promise<void> {
  if (!isWebGLAvailable()) {
    status.set('gl', 'fail', 'Renderer: WebGL2 unavailable');
    showFatal(
      'Your browser or GPU does not support WebGL 2, which GTA Kolkata needs. ' +
        'Try a current version of Chrome, Firefox, Edge or Safari with hardware acceleration enabled.',
    );
    return;
  }
  const game = new Game(document.getElementById('game') as HTMLCanvasElement, status);
  await game.init();
  game.start();
}

boot().catch((err) => {
  console.error(err);
  status.set('boot', 'fail', `Startup error: ${err instanceof Error ? err.message : String(err)}`);
  showFatal('Something went wrong starting the game. Check the browser console for details.');
});
