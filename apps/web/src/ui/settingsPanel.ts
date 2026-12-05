import type { Settings, SettingsStore } from '../game/settings';
import './settingsPanel.css';
import { BENGALI_FONT } from './fonts';
import { CHEATS } from '../game/cheats';

const SEASON_OPTIONS: [string, string][] = [
  ['auto', 'Follow the calendar'],
  ['shorot', 'শরৎ Shorot (autumn)'],
  ['borsha', 'বর্ষা Borsha (monsoon)'],
  ['sheet', 'শীত Sheet (winter)'],
  ['grishmo', 'গ্রীষ্ম Grishmo (summer)'],
  ['boshonto', 'বসন্ত Boshonto (spring)'],
];

/** Settings screen: language, accessibility, audio mixer, season and festival (mouse/touch friendly). */
export class SettingsPanel {
  private readonly root = document.createElement('div');
  private open_ = false;

  constructor(
    private readonly store: SettingsStore,
    private readonly festivals: () => { id: string; label: string }[],
    private readonly extra: {
      quality: () => string;
      cycleQuality: () => string;
      /** Optional extra section (key rebinding) added above the cheat list. */
      controls?: () => HTMLElement;
    },
  ) {
    this.root.id = 'settings-panel';
    this.root.hidden = true;
    this.root.style.fontFamily = BENGALI_FONT;
    document.body.appendChild(this.root);
    window.addEventListener('keydown', (e) => e.code === 'Escape' && this.close());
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

  private build(): void {
    const s = this.store.get();
    this.root.innerHTML = '';
    const card = div('card');
    const h = document.createElement('h3');
    h.textContent = 'সেটিংস · Settings';
    card.append(h);

    card.append(
      row(
        'ভাষা · Language',
        select(
          [
            ['en', 'English'],
            ['bn', 'বাংলা'],
            ['hi', 'हिन्दी'],
          ],
          s.language,
          (v) => this.store.update({ language: v as Settings['language'] }),
        ),
      ),
      row(
        'কথোপকথনের ভাষা · बातचीत की भाषा · Conversation language',
        select(
          [
            ['bn', 'বাংলা Bengali'],
            ['hi', 'हिन्दी Hindi'],
          ],
          s.conversationLanguage,
          (v) => this.store.update({ conversationLanguage: v as Settings['conversationLanguage'] }),
        ),
      ),
      row(
        'বাংলা সংখ্যা · Bengali numerals',
        check(s.bengaliNumerals, (v) => this.store.update({ bengaliNumerals: v })),
      ),
      row(
        'সাবটাইটেলের আকার · Subtitle size',
        range(0.8, 2, 0.1, s.subtitleScale, (v) => this.store.update({ subtitleScale: v })),
      ),
      row(
        'রং-অন্ধ সহায়ক · Colour-blind-safe colours',
        check(s.colorBlind, (v) => this.store.update({ colorBlind: v })),
      ),
      row(
        'কম নড়াচড়া · Reduced motion',
        check(s.reducedMotion, (v) => this.store.update({ reducedMotion: v })),
      ),
      row(
        'সবসময় দৌড় · Always run (Shift = walk)',
        check(s.alwaysRun, (v) => this.store.update({ alwaysRun: v })),
      ),
      row(
        'শান্ত মোড · Calm mode',
        check(s.calm, (v) => this.store.update({ calm: v })),
      ),
      row(
        'শব্দের ক্যাপশন · Sound captions',
        check(s.soundCaptions, (v) => this.store.update({ soundCaptions: v })),
      ),
    );
    for (const [bus, label] of [
      ['music', 'গান · Music'],
      ['ambience', 'পরিবেশ · Ambience'],
      ['voice', 'কণ্ঠ · Voice'],
      ['effects', 'শব্দ · Effects'],
    ] as const) {
      card.append(
        row(
          label,
          range(0, 1, 0.05, s.volumes[bus], (v) =>
            this.store.update({ volumes: { [bus]: v } as Settings['volumes'] }),
          ),
        ),
      );
    }
    card.append(
      row(
        'ঋতু · Season',
        select(SEASON_OPTIONS, s.seasonMode, (v) =>
          this.store.update({ seasonMode: v as Settings['seasonMode'] }),
        ),
      ),
      row(
        'উৎসব · Festival',
        select(
          [
            ['auto', 'Follow the calendar'],
            ...this.festivals().map((f) => [f.id, f.label] as [string, string]),
          ],
          s.festivalMode,
          (v) => this.store.update({ festivalMode: v }),
        ),
      ),
    );
    const q = document.createElement('button');
    q.textContent = `গ্রাফিক্স · Graphics: ${this.extra.quality()}`;
    q.style.cssText =
      'padding:6px 12px;border:0;border-radius:6px;background:#2a3350;color:#f4f1e8;cursor:pointer';
    q.addEventListener(
      'click',
      () => (q.textContent = `গ্রাফিক্স · Graphics: ${this.extra.cycleQuality()}`),
    );
    card.append(row('গ্রাফিক্স মান · Quality', q));

    if (this.extra.controls) card.append(this.extra.controls());
    card.append(cheatsHelp());

    const close = document.createElement('button');
    close.className = 'close';
    close.textContent = 'ঠিক আছে · Done';
    close.addEventListener('click', () => this.close());
    card.append(close);
    this.root.append(card);
  }
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}
function row(label: string, control: HTMLElement): HTMLElement {
  const r = div('row');
  const l = document.createElement('span');
  l.textContent = label;
  r.append(l, control);
  return r;
}
function select(
  options: [string, string][],
  value: string,
  on: (v: string) => void,
): HTMLSelectElement {
  const el = document.createElement('select');
  for (const [v, text] of options) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = text;
    el.append(o);
  }
  el.value = value;
  el.addEventListener('change', () => on(el.value));
  return el;
}
function check(value: boolean, on: (v: boolean) => void): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'checkbox';
  el.checked = value;
  el.addEventListener('change', () => on(el.checked));
  return el;
}
function range(
  min: number,
  max: number,
  step: number,
  value: number,
  on: (v: number) => void,
): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'range';
  el.min = String(min);
  el.max = String(max);
  el.step = String(step);
  el.value = String(value);
  el.addEventListener('input', () => on(Number(el.value)));
  return el;
}

/** Collapsible list of the typed cheat codes. */
function cheatsHelp(): HTMLElement {
  const d = document.createElement('details');
  d.style.cssText = 'margin:8px 0;font-size:13px';
  const sum = document.createElement('summary');
  sum.textContent = 'চিট কোড · Cheats (for fun; may disable achievements)';
  sum.style.cursor = 'pointer';
  d.append(sum);
  const note = document.createElement('div');
  note.textContent =
    'Press ` (backtick) while playing, then type a code within 12 seconds. Letters only.';
  note.style.cssText = 'opacity:.75;margin:4px 0';
  d.append(note);
  for (const c of CHEATS) {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:8px;margin:2px 0';
    const code = document.createElement('code');
    code.textContent = c.code;
    code.style.cssText = 'min-width:110px;color:#ffd36b';
    const text = document.createElement('span');
    text.textContent = c.english;
    r.append(code, text);
    d.append(r);
  }
  return d;
}
