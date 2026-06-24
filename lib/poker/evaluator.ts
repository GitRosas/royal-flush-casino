import type { Card, Rank } from "@/types/cards";
import { rankName, rankNamePlural } from "@/lib/cards";

/**
 * Avaliador de maos de Poker.
 *
 * Estrategia: para 7 cartas, geramos todas as C(7,5)=21 combinacoes de 5
 * cartas, avaliamos cada uma e escolhemos a melhor. E barato (21 combos) e
 * elimina toda a ambiguidade — preferimos correcao a micro-otimizacao.
 *
 * Cada mao reduz-se a {category, tiebreak[]}:
 *  - category: 0=carta alta ... 8=straight flush (ver HandCategory)
 *  - tiebreak: lista de ranks por ordem de importancia para desempate
 *    (kickers incluidos). Comparacao lexicografica resolve tudo.
 */

export enum HandCategory {
  HighCard = 0,
  Pair = 1,
  TwoPair = 2,
  ThreeOfAKind = 3,
  Straight = 4,
  Flush = 5,
  FullHouse = 6,
  FourOfAKind = 7,
  StraightFlush = 8,
}

export interface HandScore {
  category: HandCategory;
  /** Ranks por ordem de prioridade de desempate. */
  tiebreak: number[];
}

export interface EvaluatedHand extends HandScore {
  /** As 5 cartas que formam a melhor mao. */
  cards: Card[];
  /** Nome legivel (pt-PT). */
  name: string;
}

/** Devolve os ranks por ordem decrescente. */
function ranksDesc(cards: Card[]): number[] {
  return cards.map((c) => c.rank).sort((a, b) => b - a);
}

/**
 * Deteta sequencia (straight). Trata a roda A-2-3-4-5 (As baixo).
 * Devolve o rank mais alto da sequencia, ou null.
 */
function straightHighRank(uniqueRanksDesc: number[]): number | null {
  if (uniqueRanksDesc.length !== 5) return null;
  const [a, , , , e] = uniqueRanksDesc;
  if (a - e === 4) return a; // 5 ranks consecutivos
  // Roda: As(14),5,4,3,2 -> sequencia ao 5
  if (
    uniqueRanksDesc[0] === 14 &&
    uniqueRanksDesc[1] === 5 &&
    uniqueRanksDesc[2] === 4 &&
    uniqueRanksDesc[3] === 3 &&
    uniqueRanksDesc[4] === 2
  ) {
    return 5;
  }
  return null;
}

/** Avalia exatamente 5 cartas. */
export function evaluate5(cards: Card[]): HandScore {
  if (cards.length !== 5) {
    throw new Error(`evaluate5 requer 5 cartas, recebeu ${cards.length}`);
  }

  const allRanksDesc = ranksDesc(cards);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  // Contagem por rank
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);

  // Entradas ordenadas por (contagem desc, rank desc)
  const entries = [...counts.entries()]
    .map(([rank, count]) => ({ rank, count }))
    .sort((a, b) => (b.count - a.count) || (b.rank - a.rank));

  const uniqueDesc = entries.map((e) => e.rank).sort((a, b) => b - a);
  const straightHigh = straightHighRank(uniqueDesc.length === 5 ? uniqueDesc : []);

  const pattern = entries.map((e) => e.count);

  if (straightHigh !== null && isFlush) {
    return { category: HandCategory.StraightFlush, tiebreak: [straightHigh] };
  }
  if (pattern[0] === 4) {
    return {
      category: HandCategory.FourOfAKind,
      tiebreak: [entries[0].rank, entries[1].rank],
    };
  }
  if (pattern[0] === 3 && pattern[1] === 2) {
    return {
      category: HandCategory.FullHouse,
      tiebreak: [entries[0].rank, entries[1].rank],
    };
  }
  if (isFlush) {
    return { category: HandCategory.Flush, tiebreak: allRanksDesc };
  }
  if (straightHigh !== null) {
    return { category: HandCategory.Straight, tiebreak: [straightHigh] };
  }
  if (pattern[0] === 3) {
    return {
      category: HandCategory.ThreeOfAKind,
      tiebreak: [entries[0].rank, entries[1].rank, entries[2].rank],
    };
  }
  if (pattern[0] === 2 && pattern[1] === 2) {
    return {
      category: HandCategory.TwoPair,
      tiebreak: [entries[0].rank, entries[1].rank, entries[2].rank],
    };
  }
  if (pattern[0] === 2) {
    return {
      category: HandCategory.Pair,
      tiebreak: [entries[0].rank, entries[1].rank, entries[2].rank, entries[3].rank],
    };
  }
  return { category: HandCategory.HighCard, tiebreak: allRanksDesc };
}

/** Compara dois HandScore. >0 se a vence, <0 se b vence, 0 empate. */
export function compareScore(a: HandScore, b: HandScore): number {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreak.length, b.tiebreak.length);
  for (let i = 0; i < len; i++) {
    const x = a.tiebreak[i] ?? 0;
    const y = b.tiebreak[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/** Gera as combinacoes de `k` indices de um total de `n`. */
function combinations(n: number, k: number): number[][] {
  const result: number[][] = [];
  const combo: number[] = [];
  const recurse = (start: number) => {
    if (combo.length === k) {
      result.push(combo.slice());
      return;
    }
    for (let i = start; i < n; i++) {
      combo.push(i);
      recurse(i + 1);
      combo.pop();
    }
  };
  recurse(0);
  return result;
}

/**
 * Avalia a melhor mao de 5 entre 5..7 cartas.
 * Lanca erro se houver menos de 5.
 */
export function evaluateBest(cards: Card[]): EvaluatedHand {
  if (cards.length < 5) {
    throw new Error(`evaluateBest requer >=5 cartas, recebeu ${cards.length}`);
  }

  let best: HandScore | null = null;
  let bestCards: Card[] = [];

  for (const combo of combinations(cards.length, 5)) {
    const five = combo.map((i) => cards[i]);
    const score = evaluate5(five);
    if (best === null || compareScore(score, best) > 0) {
      best = score;
      bestCards = five;
    }
  }

  const score = best!;
  return {
    ...score,
    cards: bestCards,
    name: handName(score),
  };
}

/** Nome legivel da mao em portugues. */
export function handName(score: HandScore): string {
  const [a, b] = score.tiebreak as [number, number];
  switch (score.category) {
    case HandCategory.StraightFlush:
      return a === 14 ? "Royal Flush" : `Straight Flush ao ${rankName(a as Rank)}`;
    case HandCategory.FourOfAKind:
      return `Quadra de ${rankNamePlural(a as Rank)}`;
    case HandCategory.FullHouse:
      return `Full de ${rankNamePlural(a as Rank)} com ${rankNamePlural(b as Rank)}`;
    case HandCategory.Flush:
      return `Cor ao ${rankName(a as Rank)}`;
    case HandCategory.Straight:
      return `Sequencia ao ${rankName(a as Rank)}`;
    case HandCategory.ThreeOfAKind:
      return `Trio de ${rankNamePlural(a as Rank)}`;
    case HandCategory.TwoPair:
      return `Dois Pares (${rankNamePlural(a as Rank)} e ${rankNamePlural(b as Rank)})`;
    case HandCategory.Pair:
      return `Par de ${rankNamePlural(a as Rank)}`;
    default:
      return `Carta alta ${rankName(a as Rank)}`;
  }
}

/**
 * Descreve a mao atual do jogador (ao vivo). Com 5+ cartas avalia a melhor
 * mao; no pre-flop descreve as 2 cartas iniciais.
 */
export function describeCurrentHand(cards: Card[], community: Card[]): string | null {
  if (cards.length < 2) return null;
  const all = [...cards, ...community];
  if (all.length >= 5) return evaluateBest(all).name;

  const [a, b] = [...cards].sort((x, y) => y.rank - x.rank);
  if (a.rank === b.rank) return `Par de ${rankNamePlural(a.rank)}`;
  const suited = cards.length === 2 && cards[0].suit === cards[1].suit;
  return `${rankName(a.rank)}-${rankName(b.rank)}${suited ? " (mesmo naipe)" : ""}`;
}

/** Nome curto da categoria (para etiquetas compactas). */
export function categoryName(category: HandCategory): string {
  switch (category) {
    case HandCategory.StraightFlush:
      return "Straight Flush";
    case HandCategory.FourOfAKind:
      return "Quadra";
    case HandCategory.FullHouse:
      return "Full House";
    case HandCategory.Flush:
      return "Cor";
    case HandCategory.Straight:
      return "Sequencia";
    case HandCategory.ThreeOfAKind:
      return "Trio";
    case HandCategory.TwoPair:
      return "Dois Pares";
    case HandCategory.Pair:
      return "Par";
    default:
      return "Carta Alta";
  }
}
