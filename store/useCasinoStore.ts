"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { GameStats, Settings, ThemeId } from "@/types/settings";
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  REBUY_CHIPS,
  STARTING_CHIPS,
} from "@/lib/constants";
import { safeStorage, STORAGE_KEY, STORAGE_VERSION } from "@/lib/storage";
import { isThemeId } from "@/lib/themes";

interface CasinoState {
  chips: number;
  settings: Settings;
  stats: GameStats;
  _hasHydrated: boolean;
  setHydrated: () => void;

  /**
   * Cadeado de segurança: qual o jogo a ocupar a carteira neste momento.
   * Garante que só se joga UM jogo de cada vez — a carteira é a mesma nos dois,
   * por isso nunca se pode gastar mais do que existe (sem duplo gasto). Transitório
   * (não é persistido): reinicia em `null` num recarregamento da página.
   */
  activeGame: "poker" | "blackjack" | null;
  setActiveGame: (game: "poker" | "blackjack" | null) => void;

  // Fichas
  addChips: (delta: number) => void;
  setChips: (value: number) => void;
  rebuy: () => void;

  // Definicoes
  setTheme: (theme: ThemeId) => void;
  updateSettings: (partial: Partial<Settings>) => void;

  // Estatisticas
  recordPoker: (p: { won: boolean; potWon: number }) => void;
  recordBlackjack: (p: {
    handsPlayed: number;
    handsWon: number;
    pushes: number;
    blackjacks: number;
  }) => void;

  resetProgress: () => void;
}

const trackPeak = (chips: number, stats: GameStats): GameStats =>
  chips > stats.peakChips ? { ...stats, peakChips: chips } : stats;

export const useCasinoStore = create<CasinoState>()(
  persist(
    (set, get) => ({
      chips: STARTING_CHIPS,
      settings: DEFAULT_SETTINGS,
      stats: DEFAULT_STATS,
      _hasHydrated: false,
      setHydrated: () => set({ _hasHydrated: true }),

      activeGame: null,
      setActiveGame: (game) => set({ activeGame: game }),

      addChips: (delta) =>
        set((s) => {
          const chips = Math.max(0, Math.round(s.chips + delta));
          return { chips, stats: trackPeak(chips, s.stats) };
        }),

      setChips: (value) =>
        set((s) => {
          const chips = Math.max(0, Math.round(value));
          return { chips, stats: trackPeak(chips, s.stats) };
        }),

      rebuy: () =>
        set((s) => ({
          chips: REBUY_CHIPS,
          stats: { ...trackPeak(REBUY_CHIPS, s.stats), rebuys: s.stats.rebuys + 1 },
        })),

      setTheme: (theme) => set((s) => ({ settings: { ...s.settings, theme } })),

      updateSettings: (partial) =>
        set((s) => ({ settings: { ...s.settings, ...partial } })),

      recordPoker: ({ won, potWon }) =>
        set((s) => ({
          stats: {
            ...s.stats,
            pokerHandsPlayed: s.stats.pokerHandsPlayed + 1,
            pokerHandsWon: s.stats.pokerHandsWon + (won ? 1 : 0),
            pokerBiggestPot: Math.max(s.stats.pokerBiggestPot, potWon),
          },
        })),

      recordBlackjack: ({ handsPlayed, handsWon, pushes, blackjacks }) =>
        set((s) => ({
          stats: {
            ...s.stats,
            blackjackHandsPlayed: s.stats.blackjackHandsPlayed + handsPlayed,
            blackjackHandsWon: s.stats.blackjackHandsWon + handsWon,
            blackjackPushes: s.stats.blackjackPushes + pushes,
            blackjackBlackjacks: s.stats.blackjackBlackjacks + blackjacks,
          },
        })),

      resetProgress: () =>
        set(() => ({
          chips: STARTING_CHIPS,
          stats: { ...DEFAULT_STATS },
        })),
    }),
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => safeStorage),
      // So persistimos dados de progresso/preferencias.
      partialize: (s) => ({ chips: s.chips, settings: s.settings, stats: s.stats }),
      // Funde (deep) os dados guardados sobre os defaults, para que campos
      // novos (ex.: musicOn) tenham valor mesmo em dados antigos.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<{
          chips: number;
          settings: Partial<Settings>;
          stats: Partial<GameStats>;
        }>;
        return {
          ...current,
          ...p,
          settings: { ...current.settings, ...(p.settings ?? {}) },
          stats: { ...current.stats, ...(p.stats ?? {}) },
        };
      },
      onRehydrateStorage: () => (state) => {
        // Tema persistido invalido (ex.: id removido/renomeado) -> volta ao classico.
        if (state && !isThemeId(state.settings.theme)) {
          state.settings.theme = "classic";
        }
        state?.setHydrated();
      },
    },
  ),
);

/**
 * Indica se o estado persistido ja foi lido do localStorage. Usar para evitar
 * incompatibilidades de hidratacao (servidor vs cliente) ao mostrar fichas,
 * definicoes, etc.
 */
export function useHasHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
    // Se ja estava hidratado antes do mount, garante o flag interno.
    if (!useCasinoStore.getState()._hasHydrated) {
      useCasinoStore.setState({ _hasHydrated: true });
    }
  }, []);
  return hydrated;
}
