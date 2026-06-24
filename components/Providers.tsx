"use client";

import { useEffect } from "react";
import { useCasinoStore } from "@/store/useCasinoStore";
import { sound } from "@/lib/sound";

/**
 * Aplica o tema/movimento/som a partir do estado global e desbloqueia o
 * audio na primeira interacao (politica dos browsers).
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const theme = useCasinoStore((s) => s.settings.theme);
  const reduceMotion = useCasinoStore((s) => s.settings.reduceMotion);
  const soundOn = useCasinoStore((s) => s.settings.soundOn);
  const volume = useCasinoStore((s) => s.settings.volume);
  const musicOn = useCasinoStore((s) => s.settings.musicOn);
  const musicVolume = useCasinoStore((s) => s.settings.musicVolume);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    sound.configure(soundOn, volume);
  }, [soundOn, volume]);

  useEffect(() => {
    sound.configureMusic(musicOn, musicVolume);
  }, [musicOn, musicVolume]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return <>{children}</>;
}
