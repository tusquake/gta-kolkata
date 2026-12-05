import './hud.css';

const MINI = 150; // minimap CSS size (kept in sync with hud.css)

/**
 * Compact HUD. Always visible: a small bar with money, chaos, time of day and a one-line objective.
 * Details (health, objective, info) show only while Tab is held or after tapping the bar.
 */
export class Hud {
  private readonly prompt = document.getElementById('prompt') as HTMLDivElement;
  private readonly speedo = document.getElementById('speedo') as HTMLDivElement;
  private readonly bar = el('div', 'bar');
  private readonly moneyEl = span('money');
  private readonly chaosEl = span('chaos');
  private readonly chaosFill = span('fill');
  private readonly hpEl = span('hp');
  private readonly hpFill = span('fill');
  private stars = 0;
  private chased = false;
  private readonly staminaEl = span('stamina');
  private readonly staminaFill = span('fill');
  private readonly timeEl = span('time');
  private readonly dot = span('dot');
  private readonly wanted = span('wanted');
  private readonly objLine = span('obj');
  private readonly expanded = el('div', 'expanded');
  private readonly objFull = el('div', 'objfull');
  private readonly info = el('div', 'info');
  private readonly toastEl = el('div', 'toast');
  private lastPrompt = '';
  private toastTimer = 0;
  private pinned = false;
  private held = false;

  constructor() {
    this.chaosEl.append(this.chaosFill);
    this.staminaEl.append(this.staminaFill);
    this.hpEl.append(this.hpFill);
    this.hpEl.title = 'Health: recovers slowly when you are out of trouble';
    this.staminaEl.title = 'Stamina: eat street food to recover';
    this.wanted.textContent = '🚓';
    this.wanted.hidden = true;
    this.objLine.hidden = true;
    this.bar.append(
      this.dot,
      this.moneyEl,
      this.hpEl,
      this.chaosEl,
      this.staminaEl,
      this.timeEl,
      this.wanted,
      this.objLine,
    );
    this.bar.title = 'Hold Tab for details';
    this.bar.addEventListener('click', () => {
      this.pinned = !this.pinned;
      this.refresh();
    });

    // The status pill from index.html (API/DB/fps) lives inside the expanded view.
    const status = document.getElementById('hud');
    this.expanded.append(
      h4('Status'),
      ...(status ? [status] : []),
      h4('Objective'),
      this.objFull,
      this.info,
    );
    this.expanded.hidden = true;
    this.toastEl.hidden = true;
    document.body.append(this.bar, this.expanded, this.toastEl);
    this.setMoney(0);
    this.setObjective(null);
  }

  /** Hold-to-expand (Tab); tapping the bar pins it open. */
  setHeld(down: boolean): void {
    if (down === this.held) return;
    this.held = down;
    this.refresh();
  }

  private refresh(): void {
    this.expanded.hidden = !(this.held || this.pinned);
  }

  setPrompt(text: string): void {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    this.prompt.textContent = text;
    this.prompt.hidden = text === '';
  }

  /** kmh = null hides the speedometer (on foot). */
  setSpeed(kmh: number | null): void {
    this.speedo.hidden = kmh === null;
    if (kmh !== null) this.speedo.textContent = `${Math.round(kmh)} km/h`;
  }

  setMoney(rupees: number): void {
    this.moneyEl.textContent = `₹${Math.round(rupees).toLocaleString('en-IN')}`;
  }

  setChaos(value: number, chased: boolean): void {
    this.chaosFill.style.width = `${Math.round(value)}%`;
    this.chaosEl.classList.toggle('hot', value >= 60);
    this.chased = chased;
    if (this.stars === 0) this.wanted.hidden = !chased;
  }

  /** Health 0..1 (thin red bar); `hurt` outlines it while in combat. */
  setVitals(fraction: number, hurt: boolean): void {
    this.hpFill.style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
    this.hpEl.classList.toggle('low', fraction < 0.25);
    this.hpEl.classList.toggle('hurt', hurt);
  }

  /** Wanted level 0..5 as stars (0 falls back to the plain police icon while chased). */
  setWanted(stars: number): void {
    if (stars === this.stars) return;
    this.stars = stars;
    this.wanted.textContent = stars > 0 ? '★'.repeat(stars) + '☆'.repeat(5 - stars) : '🚓';
    this.wanted.hidden = stars === 0 && !this.chased;
    this.wanted.title = stars > 0 ? `Wanted level ${stars}` : '';
  }

  /** Stamina 0..1 (thin bar next to the chaos meter). */
  setStamina(fraction: number): void {
    this.staminaFill.style.width = `${Math.round(fraction * 100)}%`;
    this.staminaEl.classList.toggle('low', fraction < 0.2);
  }

  /** Small sun / sunrise / moon icon plus HH:MM. */
  setTime(hour: number): void {
    const h = Math.floor(hour) % 24;
    const m = Math.floor((hour - Math.floor(hour)) * 60);
    const icon = h >= 19 || h < 5 ? '🌙' : h < 8 || h >= 17 ? '🌅' : '☀️';
    this.timeEl.textContent = `${icon} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /** Green dot when API and database are healthy. */
  setHealth(ok: boolean): void {
    this.dot.classList.toggle('bad', !ok);
    this.dot.title = ok ? 'API and database OK' : 'API or database unreachable (saving locally)';
  }

  /** One-line objective in the bar; details in the expanded view. Pass null to hide. */
  setObjective(
    o: { title: string; text: string; timer: number | null; extra?: string } | null,
  ): void {
    if (!o) {
      this.objLine.hidden = true;
      this.objFull.textContent = 'No active mission. Look for yellow beacons.';
      return;
    }
    this.objLine.hidden = false;
    const t =
      o.timer === null
        ? ''
        : ` <span class="t ${o.timer < 15 ? 'low' : ''}">${Math.ceil(o.timer)}s</span>`;
    this.objLine.innerHTML = '<span class="txt"></span>' + t;
    (this.objLine.querySelector('.txt') as HTMLElement).textContent = `${o.title}: ${o.text}`;
    this.objFull.innerHTML =
      '<div class="title"></div><div class="text"></div><div class="extra"></div>';
    (this.objFull.querySelector('.title') as HTMLElement).textContent = o.title;
    (this.objFull.querySelector('.text') as HTMLElement).textContent = o.text;
    (this.objFull.querySelector('.extra') as HTMLElement).textContent = o.extra ?? '';
  }

  /** Free-form lines for the expanded view (season, weather, quality, ...). */
  setInfo(lines: string[]): void {
    this.info.innerHTML = '<h4>Info</h4>';
    for (const l of lines) {
      const d = document.createElement('div');
      d.textContent = l;
      this.info.append(d);
    }
  }

  toast(text: string, sub = '', kind: 'good' | 'bad' | 'info' = 'info', ms = 3200): void {
    this.toastEl.className = kind === 'info' ? '' : kind;
    this.toastEl.textContent = text;
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      this.toastEl.append(s);
    }
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toastEl.hidden = true), ms);
  }
}

export const MINIMAP_SIZE = MINI;

function el(tag: string, id: string): HTMLDivElement {
  const e = document.createElement(tag) as HTMLDivElement;
  e.id = id;
  return e;
}
function span(cls: string): HTMLSpanElement {
  const e = document.createElement('span');
  e.className = cls;
  return e;
}
function h4(text: string): HTMLElement {
  const e = document.createElement('h4');
  e.textContent = text;
  return e;
}
