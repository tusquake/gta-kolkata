import type { MissionDef } from '../missions/runner';
import { NIGHT_TITLE } from '../story/nightCity';
import {
  STATUS_LABEL,
  buildMissionLog,
  type LogEntry,
  type LogGroup,
  type LogSource,
} from '../story/missionLog';
import { heartsText } from '../story/bonds';
import type { LogExtras } from '../story/storyExtras';
import { PROTAGONISTS, protagonistById, type ProtagonistId } from '../story/protagonists';
import { BENGALI_FONT } from './fonts';
import './missionLogPanel.css';

export interface MissionLogDeps {
  defs: () => readonly MissionDef[];
  source: LogSource;
  /** Id of the tracked mission, or null. */
  tracked: () => string | null;
  onTrack: (missionId: string | null) => void;
  /** Who you are now (null = the original player). */
  protagonist: () => ProtagonistId | null;
  /** True while a mission runs (protagonist switching is disabled then). */
  missionActive: () => boolean;
  /** Is the second arc unlocked? Controls whether the "Play as" row is shown. */
  arcUnlocked: () => boolean;
  onSwitch: (id: ProtagonistId) => string | void;
  /** Medals, replay, hidden missions and bond hearts (story/storyExtras.ts). */
  extras?: () => LogExtras;
}

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Mission Log: every mission, grouped by arc and category, with status and a Track button. */
export class MissionLogPanel {
  private readonly root = el('div');
  private open_ = false;
  private note = '';
  /** Which groups the player has toggled open/closed (survives refresh). */
  private readonly openGroups = new Map<string, boolean>();

  constructor(private readonly deps: MissionLogDeps) {
    this.root.id = 'mission-log';
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    document.body.appendChild(this.root);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.open_ && this.close());
  }

  get isOpen(): boolean {
    return this.open_;
  }

  toggle(): void {
    if (this.open_) this.close();
    else this.show();
  }

  show(): void {
    this.build();
    this.root.hidden = false;
    this.open_ = true;
  }

  close(): void {
    this.root.hidden = true;
    this.open_ = false;
  }

  /** Re-draws when open (call after a mission changes state). */
  refresh(): void {
    if (this.open_) this.build();
  }

  /** Adds a "Mission Log" button to the pause menu (if it exists). */
  attachToMenu(): void {
    const row = document.querySelector('#menu .panel .row');
    if (!row || row.querySelector('[data-ml]')) return;
    const b = el('button', undefined, 'Missions');
    b.dataset.ml = '1';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.show();
    });
    row.appendChild(b);
  }

  private build(): void {
    const scroll = this.root.querySelector('.card')?.scrollTop ?? 0;
    const model = buildMissionLog(this.deps.defs(), this.deps.source);
    const card = el('div', 'card');
    const head = el('div', 'ml-head');
    head.append(el('h3', undefined, 'মিশন লগ · Mission Log'));
    const close = el('button', 'primary', 'Close ✕');
    close.addEventListener('click', () => this.close());
    head.append(close);
    const bar = el('div', 'ml-bar');
    const fill = el('i');
    fill.style.width = `${model.percent}%`;
    bar.append(fill);
    card.append(
      head,
      el('div', 'ml-pct', `${model.percent}% complete · ${model.done}/${model.total} missions`),
      bar,
    );
    if (this.note) card.append(el('div', 'ml-pct', this.note));
    if (this.deps.arcUnlocked()) card.append(this.whoRow());
    const firstOpen = model.groups.findIndex((g) => g.done < g.total);
    model.groups.forEach((g, i) => card.append(this.groupEl(g, i === firstOpen)));
    card.append(...this.extraSections());
    this.root.replaceChildren(card);
    card.scrollTop = scroll;
  }

  private whoRow(): HTMLElement {
    const row = el('div', 'ml-who');
    const cur = protagonistById(this.deps.protagonist());
    row.append(
      el(
        'span',
        undefined,
        `${NIGHT_TITLE.bengali} · ${NIGHT_TITLE.romanised} — you are: ${cur ? cur.romanised : 'yourself'}`,
      ),
    );
    const busy = this.deps.missionActive();
    for (const p of PROTAGONISTS) {
      const b = el('button', cur?.id === p.id ? 'ml-on' : undefined, `Play as ${p.romanised}`);
      b.disabled = busy || cur?.id === p.id;
      b.title = busy ? 'Finish or leave the current mission first' : p.role;
      b.addEventListener('click', () => {
        this.note = this.deps.onSwitch(p.id) ?? '';
        this.build();
      });
      row.append(b);
    }
    return row;
  }

  private groupEl(g: LogGroup, defaultOpen: boolean): HTMLElement {
    const d = el('details');
    d.open = this.openGroups.get(g.id) ?? defaultOpen;
    d.addEventListener('toggle', () => this.openGroups.set(g.id, d.open));
    const sum = el('summary');
    const left = el('span', undefined, `${g.titleBn} · ${g.titleEn}`);
    left.append(el('small', undefined, g.subtitle));
    sum.append(left, el('span', undefined, `${g.done}/${g.total}`));
    d.append(sum);
    for (const e of g.entries) d.append(this.entryEl(e));
    return d;
  }

  private entryEl(e: LogEntry): HTMLElement {
    const item = el('div', 'ml-item');
    const row = el('div', 'ml-row');
    const title = el('span', 'ml-title', e.titleBn ? `${e.titleBn} · ${e.title}` : e.title);
    if (e.titleRomanised) title.append(el('small', undefined, e.titleRomanised));
    row.append(title);
    const status = el(
      'span',
      `ml-status ${e.status}`,
      e.failed && e.status === 'available' ? 'Failed · try again' : STATUS_LABEL[e.status],
    );
    row.append(status);
    item.append(row, el('div', 'ml-blurb', e.blurb));
    const meta = el('div', 'ml-meta');
    meta.append(el('span', undefined, `Reward ₹${e.reward}`));
    const who = protagonistById(e.protagonist);
    if (who) meta.append(el('span', 'ml-tag', `Play as ${who.romanised}`));
    if (e.lockReason) meta.append(el('span', 'ml-lock', e.lockReason));
    if (e.status !== 'done') {
      const tracking = this.deps.tracked() === e.id;
      const t = el('button', tracking ? 'ml-on' : undefined, tracking ? 'Tracking ✓' : 'Track');
      t.addEventListener('click', () => {
        this.deps.onTrack(tracking ? null : e.id);
        this.build();
      });
      meta.append(t);
    }
    const ex = this.deps.extras?.();
    const medal = e.status === 'done' ? ex?.medal(e.id) : null;
    if (ex && medal) {
      meta.append(el('span', 'ml-medal', `${medal.icon} ${medal.label} · ${medal.detail}`));
    }
    if (ex && e.status === 'done') {
      const r = el('button', undefined, 'Replay (half pay)');
      r.disabled = !ex.canReplay(e.id);
      r.addEventListener('click', () => {
        const msg = ex.onReplay(e.id);
        if (msg) {
          this.note = msg;
          this.build();
        } else this.close();
      });
      meta.append(r);
    }
    item.append(meta);
    return item;
  }

  /** Hidden missions ("???" until found) and the relationship hearts. */
  private extraSections(): HTMLElement[] {
    const ex = this.deps.extras?.();
    if (!ex) return [];
    const out: HTMLElement[] = [];
    const hid = ex.hidden();
    if (hid.hints.length) {
      const d = el('details');
      const sum = el('summary');
      sum.append(
        el('span', undefined, '??? · গোপন সন্ধান · Hidden finds'),
        el('span', undefined, `${hid.found}/${hid.total}`),
      );
      d.append(sum);
      for (const h of hid.hints) {
        const item = el('div', 'ml-item');
        const row = el('div', 'ml-row');
        row.append(el('span', 'ml-title', '???'), el('span', 'ml-status locked', 'Undiscovered'));
        item.append(row, el('div', 'ml-blurb', h));
        d.append(item);
      }
      out.push(d);
    }
    const d = el('details');
    const sum = el('summary');
    sum.append(el('span', undefined, '♥ সম্পর্ক · Bonds'), el('span', undefined, ''));
    d.append(sum);
    for (const r of ex.bonds()) {
      const item = el('div', 'ml-item');
      const row = el('div', 'ml-row');
      row.append(
        el('span', 'ml-title', `${r.bn} · ${r.en}`),
        el('span', 'ml-hearts', `${heartsText(r.hearts)} ${r.value}`),
      );
      item.append(row);
      if (r.next) item.append(el('div', 'ml-blurb', `At ${r.next.at}: ${r.next.label.en}`));
      d.append(item);
    }
    out.push(d);
    return out;
  }
}
