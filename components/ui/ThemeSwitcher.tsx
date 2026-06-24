"use client";

import { THEMES } from "@/lib/themes";
import { useCasinoStore } from "@/store/useCasinoStore";
import { sound } from "@/lib/sound";
import { cn } from "@/lib/cn";

/** Seletor visual dos 4 temas (usado nas Definicoes). */
export function ThemeSwitcher() {
  const theme = useCasinoStore((s) => s.settings.theme);
  const setTheme = useCasinoStore((s) => s.setTheme);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {THEMES.map((t) => {
        const active = t.id === theme;
        return (
          <button
            key={t.id}
            onClick={() => {
              setTheme(t.id);
              sound.play("click");
            }}
            aria-pressed={active}
            className={cn(
              "group flex flex-col gap-2 rounded-xl border p-3 text-left transition-all",
              active
                ? "border-primary bg-primary/10 shadow-glow"
                : "border-border bg-surface/60 hover:border-primary/50",
            )}
          >
            <div className="flex gap-1">
              {t.swatches.map((c, i) => (
                <span
                  key={i}
                  className="h-7 w-full rounded-md ring-1 ring-black/30"
                  style={{ background: c }}
                />
              ))}
            </div>
            <div>
              <div className="text-sm font-semibold">{t.name}</div>
              <div className="text-xs text-text-muted">{t.description}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
