// Conversation language: which language characters speak in (Bengali or Hindi).
import type { DialogueLine } from './types';

export type ConversationLanguage = 'bn' | 'hi';

export const CONVERSATION_LANGUAGES: readonly ConversationLanguage[] = ['bn', 'hi'];

export function isConversationLanguage(v: unknown): v is ConversationLanguage {
  return v === 'bn' || v === 'hi';
}

export interface LineText {
  /** Native script of the spoken language (Bengali or Devanagari). */
  script: string;
  /** Latin-letter spelling. */
  romanised: string;
  english: string;
  /** BCP-47 prefix used for voice selection. */
  lang: ConversationLanguage;
}

/** The line's text in the given language; falls back to Bengali when no Hindi version exists. */
export function lineText(line: DialogueLine, lang: ConversationLanguage): LineText {
  if (lang === 'hi' && line.hindiScript && line.hindiRomanised) {
    return {
      script: line.hindiScript,
      romanised: line.hindiRomanised,
      english: line.englishMeaning,
      lang: 'hi',
    };
  }
  return {
    script: line.bengaliScript,
    romanised: line.romanised,
    english: line.englishMeaning,
    lang: 'bn',
  };
}

export interface HindiEntry {
  hindiScript: string;
  romanised: string;
  englishMeaning?: string;
  reviewed?: boolean;
}

/** Returns copies of the lines with Hindi fields attached where the table has the id. */
export function attachHindi(
  lines: readonly DialogueLine[],
  table: Readonly<Record<string, HindiEntry>>,
): DialogueLine[] {
  return lines.map((l) => {
    const h = table[l.id];
    return h ? { ...l, hindiScript: h.hindiScript, hindiRomanised: h.romanised } : l;
  });
}
