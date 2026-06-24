import type { BotLevel } from "./poker";

export type ThemeId = "classic" | "vegas" | "modern" | "monte-carlo";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  description: string;
  /** Cores de pre-visualizacao (hex) para o seletor. */
  swatches: string[];
}

export interface Settings {
  theme: ThemeId;
  soundOn: boolean;
  volume: number; // 0..1
  /** Musica de fundo ambiente. */
  musicOn: boolean;
  musicVolume: number; // 0..1
  aiEnabled: boolean;
  /** Numero de bots na mesa de poker (3..5). */
  pokerBots: number;
  /** Nivel base dos bots de poker. */
  botLevel: BotLevel;
  /** Reduz/elimina animacoes. */
  reduceMotion: boolean;
  /** Oculta o saldo de fichas na interface. */
  hideBalance: boolean;
}

export interface GameStats {
  // Poker
  pokerHandsPlayed: number;
  pokerHandsWon: number;
  pokerBiggestPot: number;
  // Blackjack
  blackjackHandsPlayed: number;
  blackjackHandsWon: number;
  blackjackPushes: number;
  blackjackBlackjacks: number;
  /** Maior saldo de fichas alguma vez atingido. */
  peakChips: number;
  /** Numero de vezes que recarregou fichas. */
  rebuys: number;
}

export interface PersistedState {
  chips: number;
  settings: Settings;
  stats: GameStats;
  version: number;
}
