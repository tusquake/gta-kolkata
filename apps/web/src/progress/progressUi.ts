import { BENGALI_FONT } from '../ui/fonts';
import '../culture/panel.css';
import './progress.css';
import { clear, el } from '../culture/dom';
import { pickText, type Lang } from '../culture/types';
import { PERKS, MAX_LEVEL, type XpGain, type XpState } from './xp';
import { SKILL_IDS, SKILL_MAX_LEVEL, SKILL_NAMES, type Skills } from './skills';
import {
  STAT_KEYS,
  STAT_LABELS,
  formatDistance,
  formatPlayTime,
  type StatKey,
  type Stats,
} from './stats';
import { TIER_LABEL, type Reputation } from './reputation';
import { streakReward, type LoginStreak } from './loginStreak';
import type { Postcards } from './postcards';

export interface ProgressUiData {
  xp: XpState;
  skills: Skills;
  stats: Stats;
  rep: Reputation;
  streak: LoginStreak;
  postcards: Postcards;
  zoneName(id: string): string;
}

const fmt = (k: StatKey, v: number): string => {
  if (k === 'distanceWalked' || k === 'distanceDriven') return formatDistance(v);
  if (k === 'secondsPlayed') return formatPlayTime(v);
  if (k === 'moneyEarned' || k === 'moneySpent') return `₹${Math.round(v).toLocaleString('en-IN')}`;
  return String(Math.round(v));
};

/** The XP chip under the money bar and the statistics screen (Digit3). Text via textContent only. */
export class ProgressUi {
  readonly panel: HTMLElement;
  private readonly body: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly chip = el('div');
  private readonly chipLevel = el('span');
  private readonly chipFill = el('i', 'xp-fill');
  private readonly chipGain = el('span', 'xp-gain');
  private gainTimer = 0;
  private lang: Lang = 'both';

  constructor(
    private readonly data: ProgressUiData,
    lang: Lang = 'both',
  ) {
    this.lang = lang;
    this.chip.id = 'xp-chip';
    this.chip.style.fontFamily = BENGALI_FONT;
    const track = el('span', 'xp-track');
    track.append(this.chipFill);
    this.chip.append(this.chipLevel, track, this.chipGain);
    document.body.append(this.chip);

    this.panel = el('div', 'culture-panel stats-panel');
    this.panel.hidden = true;
    this.panel.style.fontFamily = BENGALI_FONT;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Statistics');
    const card = el('div', 'cp-card');
    const head = el('div', 'cp-head');
    const left = el('div');
    this.title = el('h2', 'cp-title');
    this.sub = el('div', 'cp-sub');
    left.append(this.title, this.sub);
    const close = el('button', 'cp-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.hide());
    head.append(left, close);
    this.body = el('div', 'cp-list');
    card.append(head, this.body);
    this.panel.append(card);
    document.body.append(this.panel);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.visible && this.hide());
    this.refreshChip();
  }

  get visible(): boolean {
    return !this.panel.hidden;
  }
  show(): void {
    this.refresh();
    this.panel.hidden = false;
  }
  hide(): void {
    this.panel.hidden = true;
  }
  toggle(): void {
    if (this.visible) this.hide();
    else this.show();
  }
  setLanguage(lang: Lang): void {
    this.lang = lang;
    if (this.visible) this.refresh();
  }
  setChipVisible(on: boolean): void {
    this.chip.hidden = !on;
  }

  /** "+60" next to the chip for a moment. */
  flashGain(g: XpGain): void {
    this.refreshChip();
    this.chipGain.textContent = `+${g.gained}`;
    this.chipGain.classList.add('on');
    window.clearTimeout(this.gainTimer);
    this.gainTimer = window.setTimeout(() => this.chipGain.classList.remove('on'), 1600);
  }

  refreshChip(): void {
    const { xp } = this.data;
    this.chipLevel.textContent = xp.maxed
      ? `Lv ${MAX_LEVEL} ★`
      : `Lv ${xp.level} · ${xp.into}/${xp.need}`;
    this.chipFill.style.width = `${Math.round(xp.fraction * 100)}%`;
    this.chip.title = 'XP: press 3 for statistics';
  }

  private text(bn: string, en: string): string {
    const t = pickText(this.lang, bn, en);
    return t.secondary ? `${t.primary} · ${t.secondary}` : t.primary;
  }

  private cell(label: string, value: string): HTMLElement {
    const c = el('div', 'st-cell');
    c.append(el('div', 'st-val', value), el('div', 'st-lbl', label));
    return c;
  }

  refresh(): void {
    const d = this.data;
    this.refreshChip();
    this.title.textContent = this.text('পরিসংখ্যান', 'Statistics');
    this.sub.textContent = this.text(
      `স্তর ${d.xp.level} · ${d.xp.xp} XP`,
      `Level ${d.xp.level} · ${d.xp.xp} XP`,
    );
    clear(this.body);

    const grid = el('div', 'st-grid');
    for (const k of STAT_KEYS) {
      const v = k === 'postcards' ? d.postcards.count : d.stats.get(k);
      const label = this.text(STAT_LABELS[k].bn, STAT_LABELS[k].en);
      grid.append(this.cell(label, k === 'postcards' ? `${v}/${d.postcards.total}` : fmt(k, v)));
    }
    this.body.append(grid);

    // Streak
    this.body.append(el('h3', '', this.text('দৈনিক ধারা', 'Daily streak')));
    const cur = d.streak.current();
    const next = streakReward(Math.max(1, cur) + (d.streak.lastDay ? 1 : 0));
    this.body.append(
      el(
        'div',
        'st-line',
        this.text(
          `এখন ${cur} দিন · সেরা ${Math.max(d.streak.best, d.stats.get('bestStreak'))} দিন · কালকের পুরস্কার ₹${next.money} + ${next.xp} XP`,
          `Now ${cur} day(s) · best ${Math.max(d.streak.best, d.stats.get('bestStreak'))} · tomorrow ₹${next.money} + ${next.xp} XP`,
        ),
      ),
    );

    // Skills
    this.body.append(el('h3', '', this.text('দক্ষতা', 'Skills')));
    for (const id of SKILL_IDS) {
      const n = SKILL_NAMES[id];
      const lv = d.skills.level(id);
      const line = el(
        'div',
        'st-line',
        `${this.text(n.bn, n.en)}: ${lv}/${SKILL_MAX_LEVEL} · ${this.text(n.how.bn, n.how.en)}`,
      );
      const bar = el('div', 'cp-bar');
      const fill = el('i');
      fill.style.width = `${Math.round(d.skills.fraction(id) * 100)}%`;
      bar.append(fill);
      this.body.append(line, bar);
    }

    // Perks
    this.body.append(el('h3', '', this.text('স্তরের সুবিধা', 'Level perks')));
    for (const p of PERKS) {
      const on = d.xp.level >= p.level;
      this.body.append(
        el(
          'div',
          `st-line${on ? '' : ' off'}`,
          `${on ? '★' : '·'} ${this.text(`স্তর ${p.level}`, `Level ${p.level}`)}: ${this.text(p.text.bn, p.text.en)}`,
        ),
      );
    }

    // Reputation
    this.body.append(el('h3', '', this.text('পাড়ার সুনাম', 'Neighbourhood reputation')));
    const rep = d.rep.entries();
    if (!rep.length)
      this.body.append(
        el('div', 'st-line off', this.text('এখনও কেউ তোমাকে চেনে না', 'Nobody knows you yet')),
      );
    for (const [zone, v] of rep.slice(0, 12)) {
      const t = TIER_LABEL[d.rep.tier(zone)];
      this.body.append(
        el(
          'div',
          'st-line',
          `${d.zoneName(zone)}: ${v > 0 ? '+' : ''}${Math.round(v)} · ${this.text(t.bn, t.en)}`,
        ),
      );
    }
  }
}
