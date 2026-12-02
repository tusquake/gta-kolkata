/** Returns true if the browser can create a WebGL2 context. */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

/** Replaces the page with a friendly full-screen message. */
export function showFatal(message: string): void {
  const el = document.getElementById('fatal');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}
