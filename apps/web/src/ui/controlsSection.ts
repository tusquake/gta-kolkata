import './platform.css';
import { ACTIONS, codeLabel, type Bindings } from '../core/bindings';

/**
 * "Controls" block for the Settings panel: every action with its key; click a key, press a new
 * one. Conflicts swap the two actions' keys; reserved keys are refused; Reset restores defaults.
 */
export function buildControlsSection(
  bindings: Bindings,
  capture: (cb: ((code: string) => void) | null) => void,
): HTMLElement {
  const sec = document.createElement('div');
  sec.className = 'controls-section';
  const h = document.createElement('h4');
  h.textContent = 'কন্ট্রোল · Controls (click a key, then press the new one)';
  const note = document.createElement('div');
  note.className = 'note';
  const list = document.createElement('div');

  const render = () => {
    list.innerHTML = '';
    for (const a of ACTIONS) {
      const r = document.createElement('div');
      r.className = 'bind';
      const l = document.createElement('span');
      l.textContent = `${a.bengali} · ${a.english}`;
      const b = document.createElement('button');
      b.className = 'key' + (bindings.isDefault(a.id) ? '' : ' changed');
      b.textContent = codeLabel(bindings.codeFor(a.id));
      b.addEventListener('click', () => {
        b.classList.add('listening');
        b.textContent = '… press a key';
        note.textContent = 'Esc cancels · বাতিল করতে Esc';
        capture((code) => {
          if (code === 'Escape') note.textContent = '';
          else {
            const res = bindings.set(a.id, code);
            note.textContent = res.ok
              ? res.swappedWith
                ? `Swapped with "${ACTIONS.find((x) => x.id === res.swappedWith)?.english}" · অদলবদল হয়েছে`
                : ''
              : res.reason === 'reserved'
                ? `${codeLabel(code)} is reserved · এই কী ব্যবহার করা যাবে না`
                : 'That key cannot be used';
          }
          capture(null);
          render();
        });
      });
      r.append(l, b);
      list.append(r);
    }
  };
  render();

  const reset = document.createElement('button');
  reset.className = 'reset';
  reset.textContent = 'ডিফল্টে ফেরো · Reset to defaults';
  reset.addEventListener('click', () => {
    capture(null);
    bindings.resetAll();
    note.textContent = 'Defaults restored · আগের মতো';
    render();
  });
  const hint = document.createElement('div');
  hint.className = 'note';
  hint.style.opacity = '0.7';
  hint.textContent =
    'Controller: left stick move · right stick look · A jump / accelerate · B run / handbrake · X enter-exit · Y mission · RB punch · LB kick · D-pad radio, talk, map, eat · Start pause';
  sec.append(h, list, reset, note, hint);
  return sec;
}
