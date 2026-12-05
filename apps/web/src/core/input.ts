import { Bindings, defaultCode } from './bindings';

/**
 * Keyboard + mouse state. Mouse-look uses pointer lock (click the canvas to capture). Physical keys
 * are translated through `bindings` on the way in, so game code always sees canonical codes.
 */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressedThisFrame = new Set<string>();
  private lookX = 0;
  private lookY = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly bindings: Bindings = new Bindings(),
  ) {
    bindings.onChange(() => this.down.clear());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault(); // Tab shows HUD details; don't move focus
      if (this.captureNext) {
        // The controls screen is waiting for a key to bind: hand it over, don't play it.
        e.preventDefault();
        e.stopImmediatePropagation(); // Esc cancels the rebind without closing the panel
        const done = this.captureNext;
        this.captureNext = null;
        done(e.code);
        return;
      }
      const code = this.bindings.translate(e.code);
      if (code === null) return;
      if (!e.repeat) this.pressedThisFrame.add(code);
      if (this.pressOnly?.has(code)) return; // a picker owns this key: presses only, never "held"
      this.down.add(code);
    });
    window.addEventListener('keyup', (e) => {
      const code = this.bindings.translate(e.code);
      if (code !== null) this.down.delete(code);
    });
    window.addEventListener('blur', () => this.down.clear());
    canvas.addEventListener('click', () => {
      // Some embedded browsers refuse pointer lock; the drag-to-look fallback below covers that.
      Promise.resolve(canvas.requestPointerLock?.()).catch(() => undefined);
    });
    // Fallback when the browser refuses pointer lock: drag with the mouse to look around.
    let dragging = false;
    canvas.addEventListener('mousedown', (e) => {
      dragging = true;
      if (e.button === 0) {
        // Left click doubles as the punch button ('Mouse0'; combat/combatHub.ts).
        this.pressedThisFrame.add('Mouse0');
        this.down.add('Mouse0');
      }
    });
    window.addEventListener('mouseup', () => {
      dragging = false;
      this.down.delete('Mouse0');
    });
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== this.canvas && !dragging) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
  }

  /** True when mouse capture is active, or a touch device is driving the controls. */
  touchMode = false;

  get locked(): boolean {
    return this.touchMode || document.pointerLockElement === this.canvas;
  }

  /** On-screen controls feed key presses and look deltas through these. */
  setVirtual(code: string, down: boolean): void {
    if (down && !this.down.has(code)) this.pressedThisFrame.add(code);
    if (down) this.down.add(code);
    else this.down.delete(code);
  }

  addLook(dx: number, dy: number): void {
    this.lookX += dx;
    this.lookY += dy;
  }

  /** Keys that report presses but are never "held" (a list UI is using them, e.g. the radio picker). */
  pressOnly: ReadonlySet<string> | null = null;

  /** Set while the controls screen waits for the next physical key (click-to-rebind). */
  captureNext: ((physicalCode: string) => void) | null = null;

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** Action-based checks (see core/bindings.ts ACTIONS); equal to the canonical code check. */
  isDownAction(action: string): boolean {
    const c = defaultCode(action);
    return c !== undefined && this.down.has(c);
  }

  pressedAction(action: string): boolean {
    const c = defaultCode(action);
    return c !== undefined && this.pressedThisFrame.has(c);
  }

  /** True only on the frame the key went down. */
  pressed(code: string): boolean {
    return this.pressedThisFrame.has(code);
  }

  /** Marks a key press as handled so nothing else reacts to it this frame. */
  consume(code: string): void {
    this.pressedThisFrame.delete(code);
  }

  /** Re-delivers a key press that was held back (it counts as pressed this frame). */
  inject(code: string): void {
    this.pressedThisFrame.add(code);
  }

  /** Mouse movement since the last call. */
  consumeLook(): [number, number] {
    const out: [number, number] = [this.lookX, this.lookY];
    this.lookX = this.lookY = 0;
    return out;
  }

  /** Call once at the end of every frame. */
  endFrame(): void {
    this.pressedThisFrame.clear();
  }
}
