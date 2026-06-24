import type { ThemeId, ThemeMeta } from "@/types/settings";

/**
 * Metadados dos temas (para o seletor visual). As cores reais vivem em
 * globals.css como CSS variables — acrescentar um tema = novo bloco la +
 * uma entrada aqui. Os componentes nao precisam de mudar.
 */
export const THEMES: ThemeMeta[] = [
  {
    id: "classic",
    name: "Clássico",
    description: "Feltro verde & dourado",
    swatches: ["#0A2A1E", "#0B6E4F", "#D4AF37"],
  },
  {
    id: "vegas",
    name: "Vegas Glam",
    description: "Preto, dourado e vermelho",
    swatches: ["#0A0A0A", "#5E1417", "#E0B84C"],
  },
  {
    id: "modern",
    name: "Moderno Escuro",
    description: "Minimal & néon",
    swatches: ["#0D0F14", "#22D3EE", "#A855F7"],
  },
  {
    id: "monte-carlo",
    name: "Monte Carlo",
    description: "Elegante e sóbrio",
    swatches: ["#14233A", "#C9A24B", "#5E2B2B"],
  },
];

export const THEME_IDS: ThemeId[] = THEMES.map((t) => t.id);

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && THEME_IDS.includes(value as ThemeId);
}
