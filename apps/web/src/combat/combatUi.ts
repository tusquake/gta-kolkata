import './combat.css';

/** DOM feedback for combat: hurt flash, hit words, arrest meter and the BUSTED / WASTED banner. */
export class CombatUi {
  private readonly root = document.createElement('div');
  private readonly hurtEl = document.createElement('div');
  private readonly popEl = document.createElement('div');
  private readonly arrestEl = document.createElement('div');
  private readonly arrestFill = document.createElement('i');
  private readonly banner = document.createElement('div');
  private hurtTimer = 0;

  constructor() {
    this.root.id = 'combat-fx';
    this.hurtEl.className = 'hurt';
    this.popEl.className = 'pop';
    this.arrestEl.className = 'arrest';
    this.arrestEl.hidden = true;
    this.arrestEl.innerHTML =
      '<div>থামো! ধরা পড়ছো… / Being arrested…</div><div class="meter"></div>';
    this.arrestEl.querySelector('.meter')!.append(this.arrestFill);
    this.banner.className = 'banner';
    this.root.append(this.hurtEl, this.popEl, this.arrestEl, this.banner);
    document.body.append(this.root);
  }

  hurt(): void {
    this.hurtEl.classList.add('on');
    clearTimeout(this.hurtTimer);
    this.hurtTimer = window.setTimeout(() => this.hurtEl.classList.remove('on'), 120);
  }

  /** A cartoon hit word ("ঠাস!"). */
  pop(text: string): void {
    this.popEl.textContent = text;
    this.popEl.classList.remove('on');
    void this.popEl.offsetWidth; // restart the animation
    this.popEl.classList.add('on');
  }

  arrest(progress: number): void {
    this.arrestEl.hidden = progress <= 0.02;
    this.arrestFill.style.width = `${Math.round(progress * 100)}%`;
  }

  showBanner(kind: 'busted' | 'wasted', english: string, bengali: string, detail: string): void {
    this.banner.className = `banner ${kind}`;
    this.banner.innerHTML = '<b></b><span></span><small></small>';
    this.banner.querySelector('b')!.textContent = english;
    this.banner.querySelector('span')!.textContent = bengali;
    this.banner.querySelector('small')!.textContent = detail;
    void this.banner.offsetWidth;
    this.banner.classList.add('on');
  }

  setBannerDetail(detail: string): void {
    const s = this.banner.querySelector('small');
    if (s) s.textContent = detail;
  }

  hideBanner(): void {
    this.banner.classList.remove('on');
  }
}
