import type { GameStats, Settings } from "@/types/settings";

// Fichas
export const STARTING_CHIPS = 10000;
export const REBUY_CHIPS = 10000;
export const LOW_CHIPS_THRESHOLD = 100;

// Poker
export const POKER_SMALL_BLIND = 25;
export const POKER_BIG_BLIND = 50;
export const POKER_BOT_BUYIN = 5000;
export const POKER_MIN_BOTS = 3;
export const POKER_MAX_BOTS = 5;
export const POKER_DEFAULT_BOTS = 4;

// Blackjack
export const BLACKJACK_DECKS = 6;
export const BLACKJACK_CHIP_VALUES = [10, 25, 100, 500] as const;

// IA
export const AI_TIMEOUT_MS = 8000;
export const AI_MODEL = "claude-sonnet-4-6";

/** Cores standard de fichas de casino por valor. */
export const CHIP_COLORS: Record<number, { bg: string; ring: string; text: string }> = {
  10: { bg: "#2E6Fdb", ring: "#1D4ED8", text: "#ffffff" }, // azul
  25: { bg: "#159B4D", ring: "#0F7A3B", text: "#ffffff" }, // verde
  100: { bg: "#222831", ring: "#0B1220", text: "#F5E9C9" }, // preto
  500: { bg: "#7C3AED", ring: "#5B21B6", text: "#ffffff" }, // roxo
  1000: { bg: "#D4AF37", ring: "#A8841C", text: "#1A1A1A" }, // dourado
  5000: { bg: "#B91C1C", ring: "#7F1D1D", text: "#ffffff" }, // vermelho
};

const CHIP_DENOMS = [5000, 1000, 500, 100, 25, 10];

/** Devolve a cor da ficha cuja denominacao melhor representa o valor. */
export function chipColorFor(value: number): { bg: string; ring: string; text: string } {
  for (const d of CHIP_DENOMS) {
    if (value >= d) return CHIP_COLORS[d];
  }
  return CHIP_COLORS[10];
}

/**
 * Decompoe um valor em fichas (denominacoes) para empilhar visualmente.
 * Devolve no maximo `maxStacks` denominacoes distintas.
 */
export function chipBreakdown(value: number, maxStacks = 4): { denom: number; count: number }[] {
  const out: { denom: number; count: number }[] = [];
  let remaining = Math.max(0, Math.floor(value));
  for (const d of CHIP_DENOMS) {
    if (out.length >= maxStacks) break;
    const count = Math.floor(remaining / d);
    if (count > 0) {
      out.push({ denom: d, count: Math.min(count, 5) });
      remaining -= count * d;
    }
  }
  if (out.length === 0 && value > 0) out.push({ denom: 10, count: 1 });
  return out;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "classic",
  soundOn: true,
  volume: 0.6,
  musicOn: true,
  musicVolume: 0.35,
  aiEnabled: false,
  pokerBots: POKER_DEFAULT_BOTS,
  botLevel: "advanced",
  reduceMotion: false,
  hideBalance: false,
};

export const DEFAULT_STATS: GameStats = {
  pokerHandsPlayed: 0,
  pokerHandsWon: 0,
  pokerBiggestPot: 0,
  blackjackHandsPlayed: 0,
  blackjackHandsWon: 0,
  blackjackPushes: 0,
  blackjackBlackjacks: 0,
  peakChips: STARTING_CHIPS,
  rebuys: 0,
};
