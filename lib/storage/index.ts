/**
 * Helpers de localStorage com seguranca para SSR (Next.js).
 * Sem base de dados nem backend — todo o progresso vive no browser.
 */

export const STORAGE_KEY = "royal-flush-casino";
export const STORAGE_VERSION = 1;

function hasWindow(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

/** Implementacao de StateStorage compativel com o middleware persist do Zustand. */
export const safeStorage = {
  getItem(name: string): string | null {
    if (!hasWindow()) return null;
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem(name: string, value: string): void {
    if (!hasWindow()) return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // localStorage cheio ou bloqueado — ignora silenciosamente.
    }
  },
  removeItem(name: string): void {
    if (!hasWindow()) return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* noop */
    }
  },
};

/**
 * Le o tema persistido diretamente do localStorage (usado pelo script
 * anti-flash no <head>, antes da hidratacao do React).
 */
export function readPersistedTheme(): string | null {
  const raw = safeStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.state?.settings?.theme ?? null;
  } catch {
    return null;
  }
}
