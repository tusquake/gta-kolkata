// "Kolkata Guide" panel (Digit5): Programme, Food quests, Quizzes, History trail.
// All text goes through textContent.
import './guidePanel.css';
import { BENGALI_FONT } from '../ui/fonts';
import { pickText, type Lang } from '../culture/types';
import { landmarkName } from '../world/landmarkSites';
import { TREATS } from './boishakhFair';
import { FOOD_QUEST } from './foodQuest';
import { TRAIL_STOPS } from './historyTrail';
import type { KolkataGuide } from './kolkataGuide';
import { PROCESSION_START } from './kolkataGuide';
import { clockText } from './pujaWeek';

export type GuideTab = 'programme' | 'food' | 'quiz' | 'trail';

const TABS: { id: GuideTab; bn: string; en: string }[] = [
  { id: 'programme', bn: 'কর্মসূচি', en: 'Programme' },
  { id: 'food', bn: 'খাবারের খোঁজ', en: 'Food quests' },
  { id: 'quiz', bn: 'কুইজ', en: 'Quizzes' },
  { id: 'trail', bn: 'ইতিহাসের পথ', en: 'History trail' },
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class GuidePanel {
  private readonly root = el('div', 'kg-panel');
  private readonly tabs = el('div', 'kg-tabs');
  private readonly body = el('div', 'kg-body');
  private tab: GuideTab = 'programme';
  private opened = false;
  private lang: Lang;
  private seen = -1;
  private timer = 0;
  private feedback = '';

  constructor(
    private readonly guide: KolkataGuide,
    opts: { lang?: Lang; getPosition: () => { x: number; z: number } },
    private readonly parent: HTMLElement = document.body,
  ) {
    this.lang = opts.lang ?? 'both';
    this.getPosition = opts.getPosition;
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Kolkata Guide');
    const head = el('div', 'kg-head');
    const title = el('div', 'kg-title');
    title.append(
      el('span', 'kg-title-bn', 'কলকাতা গাইড'),
      el('small', 'kg-title-en', 'Kolkata Guide'),
    );
    const close = el('button', 'kg-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', () => this.close());
    head.append(title, close);
    this.root.append(head, this.tabs, this.body);
    this.parent.appendChild(this.root);
    this.draw();
  }

  private readonly getPosition: () => { x: number; z: number };

  get isOpen(): boolean {
    return this.opened;
  }

  setLanguage(lang: Lang): void {
    this.lang = lang;
    this.draw();
  }

  open(tab?: GuideTab): void {
    if (tab) this.tab = tab;
    this.opened = true;
    this.root.hidden = false;
    this.draw();
  }

  close(): void {
    this.opened = false;
    this.root.hidden = true;
  }

  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }

  /** Call every frame: redraws once a second (and straight away when quest data changed). */
  update(dt: number): void {
    if (!this.opened) return;
    this.timer += dt;
    if (this.seen !== this.guide.version || (this.timer > 1 && this.tab !== 'quiz')) this.draw();
  }

  destroy(): void {
    this.root.remove();
  }

  // ---- drawing ------------------------------------------------------------------------------

  private t(bn: string, en: string): string {
    const p = pickText(this.lang, bn, en);
    return p.secondary ? `${p.primary} · ${p.secondary}` : p.primary;
  }

  private draw(): void {
    this.seen = this.guide.version;
    this.timer = 0;
    this.tabs.replaceChildren();
    for (const t of TABS) {
      const b = el('button', 'kg-tab', this.t(t.bn, t.en));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === this.tab));
      b.addEventListener('click', () => {
        this.tab = t.id;
        this.feedback = '';
        this.draw();
      });
      this.tabs.append(b);
    }
    this.body.replaceChildren();
    if (this.tab === 'programme') this.drawProgramme();
    else if (this.tab === 'food') this.drawFood();
    else if (this.tab === 'quiz') this.drawQuiz();
    else this.drawTrail();
  }

  private distanceText(p: { x: number; z: number }): string {
    const me = this.getPosition();
    return `${Math.round(Math.hypot(p.x - me.x, p.z - me.z))} m`;
  }

  private btn(label: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', 'kg-btn', label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  private trackButton(spot: { x: number; z: number } | null, label: string): HTMLElement {
    const on = !!spot && this.guide.tracked?.label === label;
    return this.btn(on ? this.t('বন্ধ', 'Stop') : this.t('মানচিত্রে', 'On map'), () => {
      if (!spot) return;
      if (on) this.guide.untrack();
      else this.guide.track(spot, label);
    });
  }

  private drawProgramme(): void {
    const prog = this.guide.programme();
    if (prog) {
      const { info, now, next } = prog;
      this.body.append(
        el('div', 'kg-h', this.t(`দুর্গাপুজো · ${info.name.bn}`, `Durga Puja · ${info.name.en}`)),
        el('div', 'kg-sub', this.t(info.summary.bn, info.summary.en)),
      );
      for (const i of info.items) {
        const live = now.includes(i);
        const row = el('div', live ? 'kg-row kg-now' : 'kg-row');
        const txt = el('div', 'kg-txt');
        txt.append(
          el('div', '', this.t(i.title.bn, i.title.en)),
          el(
            'div',
            'kg-sub',
            `${clockText(i.from)}–${clockText(i.to === 24 ? 23.99 : i.to)} · ${this.t(i.where.bn, i.where.en)} · ${this.distanceText(i.at)}${live ? ' · ' + this.t('এখন চলছে', 'on now') : ''}`,
          ),
        );
        row.append(txt, this.trackButton(i.at, i.id));
        this.body.append(row);
      }
      if (next)
        this.body.append(
          el(
            'div',
            'kg-sub',
            `${this.t('পরবর্তী', 'Next')}: ${this.t(next.title.bn, next.title.en)} ${clockText(next.from)}`,
          ),
        );
    } else {
      this.body.append(
        el('div', 'kg-h', this.t('দুর্গাপুজো ষষ্ঠী থেকে দশমী', 'Durga Puja, Shashthi to Dashami')),
        el(
          'div',
          'kg-sub',
          this.t(
            'পুজোর পাঁচ দিনে এখানে প্রতিদিনের কর্মসূচি দেখা যাবে।',
            "During the five Puja days this tab lists each day's programme and where to go.",
          ),
        ),
      );
    }
    const proc = this.guide.procession;
    if (proc.active) {
      const row = el('div', 'kg-row kg-now');
      const txt = el('div', 'kg-txt');
      txt.append(
        el('div', '', this.t('বিসর্জনের শোভাযাত্রা চলছে', 'Bisarjan procession under way')),
        el(
          'div',
          'kg-sub',
          `${Math.round(proc.progress * 100)}% · ${this.t('প্রতিমার সঙ্গে হাঁটুন', 'walk beside the idol')}`,
        ),
      );
      row.append(txt, this.trackButton(PROCESSION_START, 'bisarjan'));
      this.body.append(row);
    }
    if (this.guide.fairIsOpen) {
      const q = this.guide.fair;
      this.body.append(
        el('div', 'kg-h', this.t('পয়লা বৈশাখের মেলা · ময়দান', 'Poila Boishakh fair · Maidan')),
        el(
          'div',
          'kg-sub',
          this.t(
            'হালখাতা: দোকানে ১৫% ছাড়। পাঁচটি মিষ্টিমুখ খুঁজুন।',
            'Halkhata: 15% off the shop. Find the five treats.',
          ),
        ),
      );
      const bar = el('div', 'kg-bar');
      const fill = el('i', '');
      fill.style.width = `${(q.collected / q.total) * 100}%`;
      bar.append(fill);
      this.body.append(bar);
      for (const t of TREATS) {
        const row = el('div', q.has(t.id) ? 'kg-row kg-done' : 'kg-row');
        const txt = el(
          'div',
          'kg-txt',
          `${q.has(t.id) ? '✓ ' : ''}${this.t(t.name.bn, t.name.en)}`,
        );
        row.append(txt);
        if (!q.has(t.id)) row.append(this.trackButton(t.at, `treat-${t.id}`));
        this.body.append(row);
      }
    }
  }

  private drawFood(): void {
    const f = this.guide.food;
    this.body.append(
      el('div', 'kg-h', this.t('কলকাতার খাদ্যরসিক', 'Foodie of Kolkata')),
      el(
        'div',
        'kg-sub',
        this.t(
          'আটটি পদের সেরা ঠিকানায় গিয়ে চেখে দেখুন (নিজে থেকেই কেনা হবে)।',
          "Visit each dish's spot to taste it (it is bought automatically).",
        ),
      ),
    );
    const bar = el('div', 'kg-bar');
    const fill = el('i', '');
    fill.style.width = `${(f.count / f.total) * 100}%`;
    bar.append(fill);
    this.body.append(bar, el('div', 'kg-sub', `${f.count} / ${f.total}`));
    for (const q of FOOD_QUEST) {
      const done = f.has(q.id);
      const row = el('div', done ? 'kg-row kg-done' : 'kg-row');
      const txt = el('div', 'kg-txt');
      const place = landmarkName(q.spotId);
      txt.append(
        el('div', '', `${done ? '✓ ' : ''}${this.t(q.name.bn, q.name.en)}`),
        el(
          'div',
          'kg-sub',
          `${this.t(q.tip.bn, q.tip.en)} · ${this.t(place.bengali, place.english)}`,
        ),
      );
      row.append(txt);
      if (!done) row.append(this.trackButton(this.guide.foodSpot(q), `food-${q.id}`));
      this.body.append(row);
    }
  }

  private drawQuiz(): void {
    const g = this.guide;
    const quiz = g.quiz;
    if (!quiz || quiz.done) {
      this.body.append(
        el('div', 'kg-h', this.t('কথার খাতা কুইজ', 'Phrasebook quiz')),
        el(
          'div',
          'kg-sub',
          this.t(
            `শোনা বাক্য থেকে পাঁচটি প্রশ্ন · শোনা হয়েছে ${g.heardCount()}টি`,
            `Five questions from phrases you have heard · ${g.heardCount()} heard so far`,
          ),
        ),
      );
      if (g.quizNote) this.body.append(el('div', 'kg-card kg-ok', g.quizNote));
      if (this.feedback) this.body.append(el('div', 'kg-card', this.feedback));
      this.body.append(
        el(
          'div',
          'kg-sub',
          `${this.t('সেরা ধারা', 'Best streak')}: ${g.quizStats.bestStreak} · ${this.t('খেলা', 'played')}: ${g.quizStats.played}`,
        ),
      );
      const b = this.btn(this.t('কুইজ শুরু', 'Start quiz'), () => {
        this.feedback = '';
        g.startQuiz();
      });
      b.style.marginTop = '8px';
      this.body.append(b);
      return;
    }
    const q = quiz.current!;
    this.body.append(
      el(
        'div',
        'kg-sub',
        `${quiz.index + 1} / ${quiz.questions.length} · ${this.t('ধারা', 'streak')} ${quiz.streak}`,
      ),
      el('div', 'kg-q', q.kind === 'meaning' ? `${q.prompt}  (${q.romanised})` : q.prompt),
      el(
        'div',
        'kg-sub',
        q.kind === 'meaning'
          ? this.t('এর মানে কী?', 'What does it mean?')
          : this.t('সঠিক বাক্যটি বেছে নিন', 'Pick the right phrase'),
      ),
    );
    if (this.feedback) this.body.append(el('div', 'kg-card', this.feedback));
    q.options.forEach((o, i) => {
      const b = el('button', 'kg-opt', o);
      b.type = 'button';
      b.addEventListener('click', () => {
        const right = quiz.questions[quiz.index]!.options[quiz.questions[quiz.index]!.answer]!;
        const ok = g.answerQuiz(i);
        this.feedback = ok ? '✓ ' + this.t('ঠিক!', 'Correct!') : '✗ ' + right;
        this.draw();
      });
      this.body.append(b);
    });
  }

  private drawTrail(): void {
    const tr = this.guide.trail;
    this.body.append(
      el('div', 'kg-h', this.t('স্থানীয় ইতিহাসের পথ', 'Local history trail')),
      el(
        'div',
        'kg-sub',
        this.t('দশটি জায়গা ক্রমানুসারে ঘুরে দেখুন।', 'Visit ten landmarks in order.'),
      ),
    );
    const bar = el('div', 'kg-bar');
    const fill = el('i', '');
    fill.style.width = `${(tr.visited / tr.total) * 100}%`;
    bar.append(fill);
    this.body.append(bar);
    TRAIL_STOPS.forEach((s, i) => {
      const done = i < tr.visited;
      const isNext = i === tr.visited;
      const row = el(
        'div',
        done ? 'kg-row kg-done' : isNext ? 'kg-row kg-now' : 'kg-row kg-locked',
      );
      const txt = el('div', 'kg-txt');
      const n = landmarkName(s.id);
      txt.append(el('div', '', `${i + 1}. ${done ? '✓ ' : ''}${this.t(n.bengali, n.english)}`));
      if (done) txt.append(el('div', 'kg-card', this.t(s.card.bn, s.card.en)));
      else if (isNext) {
        const spot = this.guide.trailSpot(s);
        txt.append(
          el(
            'div',
            'kg-sub',
            `${this.t('পরের গন্তব্য', 'Next stop')} · ${spot ? this.distanceText(spot) : ''}`,
          ),
        );
      }
      row.append(txt);
      if (isNext) row.append(this.trackButton(this.guide.trailSpot(s), `trail-${s.id}`));
      this.body.append(row);
    });
  }
}
