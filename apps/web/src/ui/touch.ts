import './touch.css';
import type { Input } from '../core/input';

/**
 * Touch-screen fallback: a virtual joystick (left), drag-to-look (right) and action buttons.
 * Only shown on devices with a coarse pointer; they feed the same Input as the keyboard.
 */
export function setupTouchControls(input: Input): boolean {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (!coarse) return false;
  input.touchMode = true;

  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = `
    <div class="stick"><div class="knob"></div></div>
    <div class="look"></div>
    <div class="btns">
      <button data-k="Space">Jump / Brake</button>
      <button data-k="KeyF">Enter / Exit</button>
      <button data-k="KeyE">Mission</button>
      <button data-k="KeyH">Horn</button>
      <button data-k="ShiftLeft">Run</button>
      <button data-k="Period">Punch</button>
      <button data-k="Comma">Kick</button>
      <button data-k="KeyP">Menu</button>
    </div>`;
  document.body.appendChild(root);

  // Joystick: maps the thumb offset onto W/A/S/D.
  const stick = root.querySelector('.stick') as HTMLElement;
  const knob = root.querySelector('.knob') as HTMLElement;
  let stickId = -1;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const release = () => {
    keys.forEach((k) => input.setVirtual(k, false));
    knob.style.transform = 'translate(0,0)';
    stickId = -1;
  };
  const move = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2;
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = max * 0.3;
    input.setVirtual('KeyW', dy < -dead);
    input.setVirtual('KeyS', dy > dead);
    input.setVirtual('KeyA', dx < -dead);
    input.setVirtual('KeyD', dx > dead);
  };
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    move(e);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === stickId && move(e));
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  // Look area.
  const look = root.querySelector('.look') as HTMLElement;
  let last: { x: number; y: number } | null = null;
  look.addEventListener('pointerdown', (e) => {
    last = { x: e.clientX, y: e.clientY };
    look.setPointerCapture(e.pointerId);
  });
  look.addEventListener('pointermove', (e) => {
    if (!last) return;
    input.addLook((e.clientX - last.x) * 1.6, (e.clientY - last.y) * 1.6);
    last = { x: e.clientX, y: e.clientY };
  });
  look.addEventListener('pointerup', () => (last = null));

  // Buttons: hold for continuous keys (Space/Shift), tap for the others.
  root.querySelectorAll<HTMLButtonElement>('button[data-k]').forEach((b) => {
    const code = b.dataset.k!;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.setVirtual(code, true);
    });
    const up = () => input.setVirtual(code, false);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
  });
  return true;
}
