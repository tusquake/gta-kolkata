/**
 * Speech sound for dialogue. If the browser has a Bengali text-to-speech voice it reads the line;
 * otherwise (or always for far-off chatter) a synthesised murmur plays: vowel-formant syllables
 * shaped from the romanised text, pitched per speaker. Volume falls off with distance.
 */

export interface VoiceProfile {
  /** Base pitch in Hz (male ~110, female ~210, child ~280, elder ~95). */
  pitch: number;
  /** Syllables per second. */
  rate: number;
}

export interface Syllable {
  /** Seconds from the start of the line. */
  t: number;
  dur: number;
  f1: number;
  f2: number;
  /** Pitch multiplier (intonation). */
  pitch: number;
  gain: number;
}

const VOWELS: Record<string, [number, number]> = {
  a: [730, 1090],
  e: [530, 1840],
  i: [270, 2290],
  o: [570, 840],
  u: [300, 870],
};

/** Stable 0..1 hash of a string. */
export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

const SPEAKER_PROFILES: Record<string, VoiceProfile> = {
  thakuma: { pitch: 215, rate: 3.6 },
  pishi: { pitch: 225, rate: 5.4 },
  'college-friend': { pitch: 235, rate: 5.6 },
  'taxi-dada': { pitch: 118, rate: 5.2 },
  'chawala-kaku': { pitch: 105, rate: 4.6 },
  'tram-conductor': { pitch: 125, rate: 5 },
  'idol-maker': { pitch: 100, rate: 3.9 },
  bookseller: { pitch: 110, rate: 4.2 },
};

/** Profile for a speaker id; unknown speakers get a stable pseudo-random voice. */
export function voiceFor(speaker: string | undefined, seed: string): VoiceProfile {
  if (speaker && SPEAKER_PROFILES[speaker]) return SPEAKER_PROFILES[speaker]!;
  const h = hash01(speaker ?? seed);
  const female = h > 0.5;
  return {
    pitch: female ? 195 + h * 60 : 95 + h * 50,
    rate: 4.2 + hash01(seed) * 1.6,
  };
}

/** Turns the romanised line into a syllable schedule (pure, deterministic). */
export function planSyllables(text: string, profile: VoiceProfile): Syllable[] {
  const out: Syllable[] = [];
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  let t = 0.05;
  const step = 1 / profile.rate;
  const total = Math.max(1, words.length);
  words.forEach((w, wi) => {
    const vowels = w.match(/[aeiou]+/g) ?? ['a'];
    vowels.forEach((v, vi) => {
      const [f1, f2] = VOWELS[v[0]!] ?? VOWELS.a!;
      const wordPos = wi / total;
      // Rising lift at the end of a question, otherwise a gentle fall across the sentence.
      const q = text.trim().endsWith('?') ? wordPos * 0.25 : -wordPos * 0.18;
      out.push({
        t,
        dur: step * (v.length > 1 ? 0.95 : 0.7),
        f1,
        f2,
        pitch: 1 + q + (vi === 0 ? 0.06 : 0),
        gain: vi === 0 ? 1 : 0.75,
      });
      t += step;
    });
    t += step * 0.45; // word gap
    if (/[,।.?!]$/.test(w)) t += step * 0.8;
  });
  return out;
}

/** Linear distance falloff: full volume inside 3 m, silent beyond `maxDist`. */
export function voiceGain(distance: number, maxDist = 28): number {
  if (distance <= 3) return 1;
  if (distance >= maxDist) return 0;
  const k = 1 - (distance - 3) / (maxDist - 3);
  return k * k;
}

/** Plays a line through Web Audio. Returns the length of the line in seconds. */
export function playMurmur(
  ctx: AudioContext,
  out: AudioNode,
  syllables: readonly Syllable[],
  profile: VoiceProfile,
  volume: number,
): number {
  if (volume <= 0.003 || syllables.length === 0) return 0;
  const t0 = ctx.currentTime + 0.03;
  const master = ctx.createGain();
  master.gain.value = volume * 0.5;
  master.connect(out);
  let end = 0;
  for (const s of syllables) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const f0 = profile.pitch * s.pitch;
    osc.frequency.setValueAtTime(f0, t0 + s.t);
    osc.frequency.linearRampToValueAtTime(f0 * 0.96, t0 + s.t + s.dur);
    const a = ctx.createBiquadFilter();
    a.type = 'bandpass';
    a.frequency.value = s.f1;
    a.Q.value = 6;
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.value = s.f2;
    b.Q.value = 8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0 + s.t);
    g.gain.linearRampToValueAtTime(s.gain, t0 + s.t + 0.025);
    g.gain.setTargetAtTime(0, t0 + s.t + s.dur * 0.7, 0.03);
    osc.connect(a).connect(g);
    osc.connect(b).connect(g);
    g.connect(master);
    osc.start(t0 + s.t);
    osc.stop(t0 + s.t + s.dur + 0.15);
    end = Math.max(end, s.t + s.dur);
  }
  return end;
}

/** Picks the first voice whose BCP-47 tag starts with `lang` ('bn' or 'hi'). Pure for testing. */
export function pickVoice<T extends { lang: string }>(
  voices: readonly T[],
  lang: string,
): T | null {
  const prefix = lang.toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix)) ?? null;
}

/** First installed browser voice for the language ('bn' or 'hi'), if any. */
export function nativeVoice(lang: 'bn' | 'hi'): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === 'undefined') return null;
  return pickVoice(speechSynthesis.getVoices(), lang);
}

/** First installed Bengali browser voice, if any. */
export function bengaliVoice(): SpeechSynthesisVoice | null {
  return nativeVoice('bn');
}

/** Reads the native-script line aloud (Bengali or Hindi voice). Returns false when none is installed. */
export function speakNative(
  text: string,
  profile: VoiceProfile,
  volume: number,
  lang: 'bn' | 'hi' = 'bn',
): boolean {
  const v = nativeVoice(lang);
  if (!v || volume <= 0.02) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v;
  u.lang = v.lang;
  u.volume = Math.min(1, volume);
  u.pitch = Math.min(2, Math.max(0.5, profile.pitch / 160));
  u.rate = 0.95;
  speechSynthesis.speak(u);
  return true;
}
