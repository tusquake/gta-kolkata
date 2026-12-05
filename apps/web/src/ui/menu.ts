import './menu.css';

export interface MenuActions {
  save(): Promise<string> | string;
  load(): Promise<string> | string;
  cycleQuality(): string;
  cycleWeather(): string;
  toggleSound(): string;
  scores(): Promise<string> | string;
  /** Optional: opens the phone (activities). */
  openPhone?(): void;
  /** When set, Save / Load open the slot picker instead of using the single slot. */
  openSlots?(): void;
  /** Opens the "How to play" tour. */
  openTour?(): void;
}

/**
 * Title card and pause menu. The pause menu opens when mouse capture is lost (Esc) or with P, and
 * closes again when you click back into the game.
 */
export class Menu {
  private readonly root = document.createElement('div');
  private readonly note = document.createElement('div');
  private open = true;
  /** When true, losing mouse capture doesn't pop the pause menu (another panel is open). */
  suppressAutoShow = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly actions: MenuActions,
  ) {
    this.root.id = 'menu';
    this.root.innerHTML = `
      <div class="panel">
        <h2>GTA Kolkata</h2>
        <p class="tag">An original open-world adventure in a stylised Kolkata</p>
        <div class="controls">
          <b>WASD</b> move · <b>Shift</b> run · <b>Space</b> jump / handbrake · <b>F</b> enter or leave a vehicle ·
          <b>E</b> start a mission · <b>H</b> horn · <b>mouse</b> look ·
          <b>.</b> / click punch · <b>,</b> kick · <b>Shift+.</b> heavy swing ·
          <b>4</b> radio stations · <b>F3</b> diagnostics · <b>U</b> settings and key rebinding · controller supported
        </div>
        <button data-a="play">Play / Resume</button>
        <button data-a="tour">How to play · কীভাবে খেলবে</button>
        <div class="row">
          <button data-a="save">Save · সেভ</button>
          <button data-a="load">Load · লোড</button>
        </div>
        <div class="row">
          <button data-a="quality">Quality</button>
          <button data-a="weather">Weather</button>
          <button data-a="sound">Sound</button>
          <button data-a="scores">Scores</button>
          <button data-a="phone">📱 Phone</button>
        </div>
        <div class="note"></div>
      </div>`;
    this.note = this.root.querySelector('.note') as HTMLDivElement;
    document.body.appendChild(this.root);

    this.root.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).dataset.a;
      if (a) void this.handle(a);
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) this.hide();
      else if (!this.suppressAutoShow) this.show();
    });
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyP') return;
      if (this.open) this.resume();
      else {
        document.exitPointerLock?.();
        this.show();
      }
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.open = true;
    this.root.hidden = false;
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
  }

  private resume(): void {
    this.hide();
    Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => undefined);
  }

  private async handle(a: string): Promise<void> {
    const A = this.actions;
    if (a === 'play') return this.resume();
    if (a === 'tour' && A.openTour) return A.openTour();
    if (a === 'phone' && A.openPhone) {
      this.hide();
      A.openPhone();
      return;
    }
    if ((a === 'save' || a === 'load') && A.openSlots) return A.openSlots();
    this.note.textContent =
      a === 'save'
        ? await A.save()
        : a === 'load'
          ? await A.load()
          : a === 'quality'
            ? A.cycleQuality()
            : a === 'weather'
              ? A.cycleWeather()
              : a === 'scores'
                ? await A.scores()
                : A.toggleSound();
  }
}
