"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCasinoStore, useHasHydrated } from "@/store/useCasinoStore";
import { THEME_IDS } from "@/lib/themes";
import { sound } from "@/lib/sound";
import { formatChips, cn } from "@/lib/cn";
import { Chip } from "./Chip";

const LINKS = [
  { href: "/", label: "Lobby", icon: "⌂" },
  { href: "/poker", label: "Poker", icon: "♠" },
  { href: "/blackjack", label: "Blackjack", icon: "♣" },
  { href: "/settings", label: "Definições", icon: "⚙" },
];

export function NavBar() {
  const pathname = usePathname();
  const hydrated = useHasHydrated();
  const chips = useCasinoStore((s) => s.chips);
  const soundOn = useCasinoStore((s) => s.settings.soundOn);
  const musicOn = useCasinoStore((s) => s.settings.musicOn);
  const hideBalance = useCasinoStore((s) => s.settings.hideBalance);
  const theme = useCasinoStore((s) => s.settings.theme);
  const updateSettings = useCasinoStore((s) => s.updateSettings);
  const setTheme = useCasinoStore((s) => s.setTheme);

  const cycleTheme = () => {
    const i = THEME_IDS.indexOf(theme);
    setTheme(THEME_IDS[(i + 1) % THEME_IDS.length]);
    sound.play("click");
  };

  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullscreen = () => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
    sound.play("click");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-6">
        <Link href="/" className="mr-2 flex items-center gap-2" aria-label="Royal Flush — Lobby">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/40">
            ♠
          </span>
          <span className="hidden font-display text-lg leading-none text-gradient-gold sm:block">
            Royal&nbsp;Flush
          </span>
        </Link>

        <nav className="flex items-center gap-1" aria-label="Navegação principal">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors sm:px-3",
                  active
                    ? "bg-primary/15 text-primary"
                    : "text-text-muted hover:bg-white/5 hover:text-text",
                )}
              >
                <span aria-hidden className="text-base">{l.icon}</span>
                <span className="hidden sm:inline">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => {
              updateSettings({ soundOn: !soundOn });
              sound.play("click");
            }}
            aria-label={soundOn ? "Desligar efeitos sonoros" : "Ligar efeitos sonoros"}
            title={soundOn ? "Efeitos sonoros ligados" : "Efeitos sonoros desligados"}
            className={cn(
              "grid h-9 w-9 place-items-center rounded-lg transition-colors hover:bg-white/5 hover:text-text",
              soundOn ? "text-text" : "text-text-muted",
            )}
          >
            <SpeakerIcon on={soundOn} />
          </button>

          <button
            onClick={() => {
              sound.unlock();
              updateSettings({ musicOn: !musicOn });
            }}
            aria-label={musicOn ? "Desligar música" : "Ligar música"}
            title={musicOn ? "Música ligada" : "Música desligada"}
            className={cn(
              "hidden h-9 w-9 place-items-center rounded-lg transition-colors hover:bg-white/5 sm:grid",
              musicOn ? "text-primary" : "text-text-muted hover:text-text",
            )}
          >
            <MusicIcon on={musicOn} />
          </button>

          <button
            onClick={cycleTheme}
            aria-label="Mudar tema"
            title="Mudar tema"
            className="hidden h-9 w-9 place-items-center rounded-lg text-text-muted transition-colors hover:bg-white/5 hover:text-text sm:grid"
          >
            <PaletteIcon />
          </button>

          <button
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Sair de ecrã inteiro" : "Ecrã inteiro"}
            title={isFullscreen ? "Sair de ecrã inteiro" : "Ecrã inteiro"}
            className="hidden h-9 w-9 place-items-center rounded-lg text-text-muted transition-colors hover:bg-white/5 hover:text-text sm:grid"
          >
            <FullscreenIcon on={isFullscreen} />
          </button>

          <button
            onClick={() => {
              updateSettings({ hideBalance: !hideBalance });
              sound.play("click");
            }}
            aria-label={hideBalance ? "Mostrar saldo" : "Ocultar saldo"}
            title={hideBalance ? "Mostrar saldo" : "Ocultar saldo"}
            className="flex items-center gap-1.5 rounded-xl border border-primary/30 bg-surface/70 py-1.5 pl-2 pr-2.5 transition-colors hover:border-primary/60 sm:gap-2 sm:pr-3"
          >
            <Chip value={1000} size={22} showValue={false} />
            <span className="min-w-[2.75rem] text-right text-sm font-semibold tabular-nums sm:min-w-[3.5rem] sm:text-base">
              {!hydrated ? "—" : hideBalance ? "••••" : formatChips(chips)}
            </span>
            <span className="hidden sm:block">
              <EyeIcon off={hideBalance} />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

const iconProps = {
  width: 17,
  height: 17,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg {...iconProps}>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {on ? (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 6a8 8 0 0 1 0 12" />
        </>
      ) : (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      )}
    </svg>
  );
}

function MusicIcon({ on }: { on: boolean }) {
  return (
    <svg {...iconProps}>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
      {!on && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="13.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="10.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="12.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M12 2a10 10 0 1 0 0 20 2 2 0 0 0 2-2 2 2 0 0 1 2-2h2a4 4 0 0 0 4-4 10 10 0 0 0-10-10Z" />
    </svg>
  );
}

function FullscreenIcon({ on }: { on: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {on ? (
        <>
          <path d="M9 4H5a1 1 0 0 0-1 1v4" />
          <path d="M15 4h4a1 1 0 0 1 1 1v4" />
          <path d="M9 20H5a1 1 0 0 1-1-1v-4" />
          <path d="M15 20h4a1 1 0 0 0 1-1v-4" />
        </>
      ) : (
        <>
          <path d="M4 9V5a1 1 0 0 1 1-1h4" />
          <path d="M20 9V5a1 1 0 0 0-1-1h-4" />
          <path d="M4 15v4a1 1 0 0 0 1 1h4" />
          <path d="M20 15v4a1 1 0 0 1-1 1h-4" />
        </>
      )}
    </svg>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-text-muted"
      aria-hidden
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}
