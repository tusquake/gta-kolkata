/** Language selector for culture panels: Bengali only, English only, or both together. */
export type Lang = 'bn' | 'en' | 'both';

/** A short text in both languages. */
export interface Bilingual {
  en: string;
  bn: string;
}

/** Picks the text(s) to show: primary line and optional secondary line. */
export function pickText(
  lang: Lang,
  bn: string,
  en: string,
): { primary: string; secondary?: string } {
  if (lang === 'bn') return { primary: bn };
  if (lang === 'en') return { primary: en };
  return { primary: bn, secondary: en };
}
