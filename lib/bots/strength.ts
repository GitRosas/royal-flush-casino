import type { Card } from "@/types/cards";
import { evaluateBest } from "@/lib/poker/evaluator";

/**
 * Formula de Chen — pontuacao de forca de uma mao pre-flop (2 cartas).
 * Resultado tipico entre ~-1 (72o) e 20 (AA).
 */
export function chenScore(hole: Card[]): number {
  if (hole.length < 2) return 0;
  const ranks = hole.map((c) => c.rank).sort((a, b) => b - a);
  const [r1, r2] = ranks;
  const suited = hole[0].suit === hole[1].suit;

  const pointFor = (rank: number): number => {
    switch (rank) {
      case 14:
        return 10; // As
      case 13:
        return 8; // Rei
      case 12:
        return 7; // Dama
      case 11:
        return 6; // Valete
      default:
        return rank / 2;
    }
  };

  let score: number;
  if (r1 === r2) {
    // Par: pontos da carta x2, minimo 5.
    score = Math.max(pointFor(r1) * 2, 5);
  } else {
    score = pointFor(r1);
    if (suited) score += 2;

    const gap = r1 - r2 - 1;
    if (gap === 1) score -= 1;
    else if (gap === 2) score -= 2;
    else if (gap === 3) score -= 4;
    else if (gap >= 4) score -= 5;

    // Bonus de sequencia: conectoras/1-gap com carta alta < Dama.
    if (gap <= 1 && r1 < 12) score += 1;
  }

  return Math.round(score);
}

/** Normaliza a pontuacao de Chen para 0..1 (AA = 1). */
export function chenNorm(hole: Card[]): number {
  const s = chenScore(hole);
  return Math.max(0, Math.min(1, s / 20));
}

/**
 * Forca de mao feita (post-flop) baseada na categoria — usada pelo bot
 * Iniciante, que nao calcula equity.
 */
export function madeStrength(hole: Card[], community: Card[]): number {
  const best = evaluateBest([...hole, ...community]);
  // Categoria 0..8 -> base; pequeno bonus pela carta mais alta de desempate.
  const base = best.category / 8;
  const kicker = (best.tiebreak[0] ?? 0) / 14 / 16;
  return Math.min(1, base + kicker);
}
