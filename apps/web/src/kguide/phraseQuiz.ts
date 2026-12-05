/**
 * Phrasebook quizzes: short multiple-choice quizzes built from phrases the player has heard.
 * Pure and seeded: the same seed gives the same quiz, and no phrase appears twice in one quiz.
 */
import { mulberry32 } from '../world/random';

export interface QuizItem {
  id: string;
  /** Script in the conversation language (Bengali or Devanagari). */
  script: string;
  romanised: string;
  english: string;
}

export type QuestionKind = 'meaning' | 'script';

export interface QuizQuestion {
  /** The phrase this question tests. */
  id: string;
  kind: QuestionKind;
  /** What the player reads: the script ('meaning') or the English ('script'). */
  prompt: string;
  /** Pronunciation of the phrase, shown with the script. */
  romanised: string;
  options: string[];
  answer: number;
}

export const QUIZ_LENGTH = 5;
export const MIN_ITEMS = 3;
const OPTIONS = 4;

function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Builds up to `count` questions from `heard` phrases (distinct ids). Wrong options come from
 * `pool` (every known phrase) so a short phrasebook still gets plausible choices.
 */
export function generateQuiz(
  heard: readonly QuizItem[],
  pool: readonly QuizItem[],
  seed: number,
  count = QUIZ_LENGTH,
): QuizQuestion[] {
  const rng = mulberry32(seed);
  const unique = new Map<string, QuizItem>();
  for (const h of heard) if (h.script && h.english && !unique.has(h.id)) unique.set(h.id, h);
  if (unique.size < MIN_ITEMS) return [];
  const chosen = shuffle([...unique.values()], rng).slice(0, Math.max(1, count));
  const out: QuizQuestion[] = [];
  for (const item of chosen) {
    const kind: QuestionKind = rng() < 0.5 ? 'meaning' : 'script';
    const text = (i: QuizItem): string => (kind === 'meaning' ? i.english : i.script);
    const correct = text(item);
    const seen = new Set([correct]);
    const wrong: string[] = [];
    for (const p of shuffle([...pool, ...unique.values()], rng)) {
      const t = text(p);
      if (p.id === item.id || !t || seen.has(t)) continue;
      seen.add(t);
      wrong.push(t);
      if (wrong.length >= OPTIONS - 1) break;
    }
    if (wrong.length === 0) continue;
    const options = shuffle([correct, ...wrong], rng);
    out.push({
      id: item.id,
      kind,
      prompt: kind === 'meaning' ? item.script : item.english,
      romanised: item.romanised,
      options,
      answer: options.indexOf(correct),
    });
  }
  return out;
}

export interface QuizReward {
  rupees: number;
  xp: number;
}

export function quizReward(correct: number, total: number, bestStreak: number): QuizReward {
  if (total <= 0 || correct <= 0) return { rupees: 0, xp: 0 };
  const perfect = correct === total;
  return {
    rupees: correct * 10 + (perfect ? 50 : 0) + (bestStreak >= 3 ? 20 : 0),
    xp: correct * 4 + (perfect ? 20 : 0),
  };
}

export interface AnswerResult {
  correct: boolean;
  answer: number;
  streak: number;
}

/** One run through a quiz. */
export class QuizSession {
  index = 0;
  correct = 0;
  streak = 0;
  bestStreak = 0;

  constructor(readonly questions: readonly QuizQuestion[]) {}

  get done(): boolean {
    return this.index >= this.questions.length;
  }

  get current(): QuizQuestion | null {
    return this.questions[this.index] ?? null;
  }

  answer(choice: number): AnswerResult | null {
    const q = this.current;
    if (!q) return null;
    const ok = choice === q.answer;
    if (ok) {
      this.correct++;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
    } else {
      this.streak = 0;
    }
    this.index++;
    return { correct: ok, answer: q.answer, streak: this.streak };
  }

  reward(): QuizReward {
    return quizReward(this.correct, this.questions.length, this.bestStreak);
  }
}
