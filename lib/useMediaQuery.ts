"use client";

import { useEffect, useState } from "react";

/**
 * Devolve true quando a media query corresponde (reativo ao redimensionar).
 * Começa em `false` no servidor/1.º render e atualiza no cliente após o mount.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [query]);

  return matches;
}

/** Atalho: ecrã pequeno (telemóvel), alinhado com o breakpoint `sm` (640px). */
export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 639px)");
}
