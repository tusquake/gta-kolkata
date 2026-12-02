import { getMiniGameHost } from './host';
import { BusGame } from './bus';
import { CarromGame } from './carrom';
import { ChaGame } from './cha';
import { ChessGame } from './chess';
import { CricketGame } from './cricket';
import { DhunuchiGame } from './dhunuchi';
import { FootballGame } from './football';
import { HaggleGame } from './haggle';
import { HilsaGame } from './hilsa';
import { KiteGame } from './kite';
import { LudoGame } from './ludo';
import type { MiniGame, MiniGameInfo, MiniGameResult, Rng } from './types';

export type MiniGameId =
  | 'football'
  | 'cricket'
  | 'carrom'
  | 'cha-phuchka'
  | 'haggle'
  | 'bus-conductor'
  | 'hilsa'
  | 'dhunuchi'
  | 'kite'
  | 'ludo'
  | 'chess';

export const MINIGAMES: Record<MiniGameId, MiniGameInfo> = {
  football: {
    id: 'football',
    title: { bn: 'ময়দানে পেনাল্টি', en: 'Maidan Penalty Shoot-out' },
    description: {
      bn: 'দিক ও জোর ঠিক করে ৫টি পেনাল্টি, ৩ গোল চাই।',
      en: 'Time your aim and power over five penalties; score three.',
    },
    reward: [40, 120],
  },
  cricket: {
    id: 'cricket',
    title: { bn: 'গলি ক্রিকেট', en: 'Gully Cricket' },
    description: {
      bn: '২ ওভারে ২২ রান, ঠিক সময়ে ব্যাট চালান।',
      en: 'Time your swing against varied deliveries: 22 runs in two overs.',
    },
    reward: [30, 150],
  },
  carrom: {
    id: 'carrom',
    title: { bn: 'ক্যারম', en: 'Carrom' },
    description: {
      bn: '৯০ সেকেন্ডে গুটি পকেটে ফেলুন, রানি তিন পয়েন্ট।',
      en: 'Flick the striker and pocket coins in 90 s; the queen is worth three.',
    },
    reward: [30, 140],
  },
  'cha-phuchka': {
    id: 'cha-phuchka',
    title: { bn: 'চা ও ফুচকার ভিড়', en: 'Cha & Phuchka Rush' },
    description: {
      bn: 'ভাঁড়ে ঠিক মাপে চা, ফুচকায় ঠিক জল, কম্বো জমান।',
      en: 'Pour cha to the line, serve phuchka with the right water, chain combos.',
    },
    reward: [30, 180],
  },
  haggle: {
    id: 'haggle',
    title: { bn: 'দাম-দর', en: 'Daam-dor Haggling' },
    description: {
      bn: 'দোকানদারের সঙ্গে দরাদরি, বাজেটের মধ্যে থেকে সস্তায় কিনুন।',
      en: "Haggle with a shopkeeper's personality; stay in budget for a bonus.",
    },
    reward: [25, 115],
  },
  'bus-conductor': {
    id: 'bus-conductor',
    title: { bn: 'বাস কন্ডাক্টর', en: 'Bus Conductor' },
    description: {
      bn: 'স্টপ হাঁকুন, ভাড়া নিন, খুচরো ফেরত দিন।',
      en: 'Call out stops, collect fares and give the right change.',
    },
    reward: [30, 160],
  },
  hilsa: {
    id: 'hilsa',
    title: { bn: 'ইলিশের বাজার', en: 'Hilsa Market' },
    description: {
      bn: 'ইলিশ ধরুন, কাঁটা দেখে ওজন আন্দাজ করুন।',
      en: 'Grab the fish on cue and estimate its weight from the scale.',
    },
    reward: [30, 130],
  },
  dhunuchi: {
    id: 'dhunuchi',
    title: { bn: 'ধুনুচি নাচ', en: 'Dhunuchi Rhythm' },
    description: {
      bn: 'ঢাকের তালে নোট ধরুন, তাল ক্রমে দ্রুত হয়।',
      en: 'Hit notes with the dhak; the tempo keeps ramping up.',
    },
    reward: [40, 150],
  },
  kite: {
    id: 'kite',
    title: { bn: 'ঘুড়ি ওড়ানো', en: 'Kite Flying' },
    description: {
      bn: 'ঘুড়ি চালিয়ে অন্যদের সুতো কাটুন, নিজের সুতো বাঁচান।',
      en: "Steer your kite, cut rivals' strings and keep your own.",
    },
    reward: [30, 140],
  },
  ludo: {
    id: 'ludo',
    title: { bn: 'আড্ডায় লুডো', en: 'Adda Ludo' },
    description: {
      bn: 'ছক্কা চেলে ঘুঁটি ঘরে তুলুন, প্রতিপক্ষকে ধরুন।',
      en: 'Roll, race your tokens home and capture rivals.',
    },
    reward: [30, 100],
  },
  chess: {
    id: 'chess',
    title: { bn: 'আড্ডায় দাবা', en: 'Adda Chess' },
    description: {
      bn: 'পুরো নিয়মে দাবা, সাদা নিয়ে কিস্তিমাত করুন।',
      en: 'Full-rules chess as white against a simple AI.',
    },
    reward: [50, 250],
  },
};

export const MINIGAME_IDS = Object.keys(MINIGAMES) as MiniGameId[];

export function isMiniGameId(id: string): id is MiniGameId {
  return id in MINIGAMES;
}

/** Create a fresh mini-game by id. `rng` (0..1) makes runs deterministic; defaults to Math.random. */
export function createMiniGame(id: MiniGameId | string, rng: Rng = Math.random): MiniGame {
  switch (id) {
    case 'football':
      return new FootballGame(rng);
    case 'cricket':
      return new CricketGame(rng);
    case 'carrom':
      return new CarromGame();
    case 'cha-phuchka':
      return new ChaGame(rng);
    case 'haggle':
      return new HaggleGame(rng);
    case 'bus-conductor':
      return new BusGame(rng);
    case 'hilsa':
      return new HilsaGame(rng);
    case 'dhunuchi':
      return new DhunuchiGame(rng);
    case 'kite':
      return new KiteGame(rng);
    case 'ludo':
      return new LudoGame(rng);
    case 'chess':
      return new ChessGame(rng);
    default:
      throw new Error(`Unknown mini-game: ${id}`);
  }
}

/** Mounts the shared overlay host and plays one mini-game; resolves when the player continues or quits. */
export function playMiniGame(
  id: MiniGameId | string,
  rng: Rng = Math.random,
): Promise<MiniGameResult> {
  return getMiniGameHost().play(createMiniGame(id, rng));
}
