/** Styles for the road-life chips (fines due, parking progress, camera flash). Injected once. */
const CSS = `
#fines-due, #park-chip {
  position: fixed; left: 8px; z-index: 20; pointer-events: none;
  font: 600 13px/1.25 system-ui, sans-serif; color: #fff;
  padding: 5px 10px; border-radius: 8px; background: rgba(20, 24, 32, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.2);
}
#fines-due { top: 38%; border-color: #ff7b6b; }
#fines-due small { display: block; font-weight: 400; opacity: 0.8; }
#park-chip { top: calc(38% + 52px); border-color: #6bd6ff; }
#camera-flash {
  position: fixed; inset: 0; z-index: 19; pointer-events: none; background: #fff; opacity: 0;
}
#camera-flash.on { animation: camera-flash 0.35s ease-out; }
@keyframes camera-flash { 0% { opacity: 0.55; } 100% { opacity: 0; } }
body.photo-mode #fines-due, body.photo-mode #park-chip { display: none; }
`;

let injected = false;
export function injectRoadLifeCss(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  const el = document.createElement('style');
  el.textContent = CSS;
  document.head.appendChild(el);
}
