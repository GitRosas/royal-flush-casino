import type { Card } from "@/types/cards";
import { cardId } from "@/types/cards";
import { createDeck, shuffle, type Rng } from "@/lib/cards";
import { compareScore, evaluateBest } from "./evaluator";

/**
 * Estima a equity (probabilidade de ganhar/empatar) de uma mao por simulacao
 * de Monte Carlo. Puro e offline — base do bot "Avancado".
 *
 * @param hole       2 cartas do jogador
 * @param community  0..5 cartas comunitarias conhecidas
 * @param numOpponents adversarios ativos
 * @param iterations numero de simulacoes (default 300)
 */
export function estimateEquity(
  hole: Card[],
  community: Card[],
  numOpponents: number,
  iterations = 300,
  rng: Rng = Math.random,
): number {
  if (numOpponents <= 0) return 1;

  const known = new Set([...hole, ...community].map(cardId));
  const baseDeck = createDeck().filter((c) => !known.has(cardId(c)));

  const cardsToFillBoard = 5 - community.length;
  const needed = numOpponents * 2 + cardsToFillBoard;

  let score = 0; // soma das fracoes ganhas (empate divide)

  for (let it = 0; it < iterations; it++) {
    const shuffled = shuffle(baseDeck, rng);
    if (shuffled.length < needed) break;

    let cursor = 0;
    const opponents: Card[][] = [];
    for (let o = 0; o < numOpponents; o++) {
      opponents.push([shuffled[cursor++], shuffled[cursor++]]);
    }
    const board = community.concat(shuffled.slice(cursor, cursor + cardsToFillBoard));

    const heroBest = evaluateBest([...hole, ...board]);

    let tiedCount = 0;
    let beaten = false;
    for (const opp of opponents) {
      const oppBest = evaluateBest([...opp, ...board]);
      const cmp = compareScore(heroBest, oppBest);
      if (cmp < 0) {
        beaten = true;
        break;
      }
      if (cmp === 0) tiedCount++;
    }

    if (!beaten) {
      score += 1 / (1 + tiedCount);
    }
  }

  return score / iterations;
}
