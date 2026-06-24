/** Junta classes condicionais (clsx minimalista). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Formata um numero de fichas em pt-PT (ex.: 12 500). */
export function formatChips(n: number): string {
  return Math.round(n).toLocaleString("pt-PT");
}
