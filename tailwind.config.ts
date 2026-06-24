import type { Config } from "tailwindcss";

/**
 * As cores sao definidas via CSS variables em globals.css (uma por tema).
 * Cada variavel guarda os canais RGB ("212 175 55") para permitir
 * utilitarios com alpha do Tailwind (ex.: bg-primary/20).
 * Acrescentar/alterar um tema = editar so o bloco de variaveis em globals.css.
 */
const withAlpha = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: withAlpha("--color-bg"),
        surface: withAlpha("--color-surface"),
        "surface-2": withAlpha("--color-surface-2"),
        felt: withAlpha("--color-felt"),
        "felt-edge": withAlpha("--color-felt-edge"),
        rail: withAlpha("--color-rail"),
        primary: withAlpha("--color-primary"),
        "primary-soft": withAlpha("--color-primary-soft"),
        accent: withAlpha("--color-accent"),
        text: withAlpha("--color-text"),
        "text-muted": withAlpha("--color-text-muted"),
        border: withAlpha("--color-border"),
        win: withAlpha("--color-win"),
        lose: withAlpha("--color-lose"),
        warning: withAlpha("--color-warning"),
        info: withAlpha("--color-info"),
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 18px 2px rgb(var(--color-primary) / 0.45)",
        "glow-accent": "0 0 18px 2px rgb(var(--color-accent) / 0.5)",
        card: "0 6px 18px -4px rgb(0 0 0 / 0.55)",
        felt: "inset 0 0 120px rgb(0 0 0 / 0.45), inset 0 0 0 12px rgb(var(--color-rail) / 0.9)",
      },
      keyframes: {
        "deal-in": {
          "0%": { transform: "translateY(-40px) scale(0.8)", opacity: "0" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        "deal-fly": {
          "0%": {
            transform:
              "translate(var(--dx, 0px), var(--dy, 0px)) rotate(var(--dr, -8deg)) scale(0.62)",
            opacity: "0",
          },
          "35%": { opacity: "1" },
          "100%": { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: "1" },
        },
        "table-in": {
          "0%": { transform: "scale(0.94) translateY(14px)", opacity: "0" },
          "100%": { transform: "scale(1) translateY(0)", opacity: "1" },
        },
        "winner-glow": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgb(var(--color-win) / 0)" },
          "50%": { boxShadow: "0 0 22px 4px rgb(var(--color-win) / 0.7)" },
        },
        "chip-drop": {
          "0%": { transform: "translateY(-18px) scale(0.7)", opacity: "0" },
          "100%": { transform: "translateY(0) scale(1)", opacity: "1" },
        },
        muck: {
          "0%": { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: "1" },
          "100%": {
            transform:
              "translate(var(--dx, 0px), var(--dy, 0px)) rotate(var(--dr, 12deg)) scale(0.5)",
            opacity: "0",
          },
        },
        "chip-to-pot": {
          "0%": { transform: "translateY(0) scale(1)", opacity: "1" },
          "100%": { transform: "translateY(-60px) scale(0.6)", opacity: "0" },
        },
        "flip-in": {
          "0%": { transform: "rotateY(90deg)", opacity: "0" },
          "100%": { transform: "rotateY(0deg)", opacity: "1" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "pop-in": {
          "0%": { transform: "scale(0.85)", opacity: "0" },
          "60%": { transform: "scale(1.04)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgb(var(--color-primary) / 0.6)" },
          "70%": { boxShadow: "0 0 0 10px rgb(var(--color-primary) / 0)" },
          "100%": { boxShadow: "0 0 0 0 rgb(var(--color-primary) / 0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "deal-in": "deal-in 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
        "deal-fly": "deal-fly 0.34s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        muck: "muck 0.45s cubic-bezier(0.4, 0, 0.7, 0.2) both",
        "flip-in": "flip-in 0.4s ease-out both",
        "fade-in": "fade-in 0.3s ease-out both",
        "pop-in": "pop-in 0.32s cubic-bezier(0.22, 1, 0.36, 1) both",
        "table-in": "table-in 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        "winner-glow": "winner-glow 1.4s ease-in-out 2",
        "chip-drop": "chip-drop 0.3s ease-out both",
        "pulse-ring": "pulse-ring 1.8s ease-out infinite",
        shimmer: "shimmer 2.5s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
