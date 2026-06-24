import { type Card, type Rank, RANKS, SUITS } from "@/types/cards";

export type Rng = () => number;

/** Cria um baralho ordenado de 52 cartas. */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

/** Cria um "shoe" com N baralhos (usado no blackjack). */
export function createShoe(numDecks: number): Card[] {
  const shoe: Card[] = [];
  for (let i = 0; i < numDecks; i++) {
    shoe.push(...createDeck());
  }
  return shoe;
}

/**
 * Fisher-Yates. Devolve um novo array (nao muta o original).
 * Aceita um Rng injetavel para tornar os testes deterministicos.
 */
export function shuffle<T>(input: readonly T[], rng: Rng = Math.random): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** Retira (pop) N cartas do topo do baralho; devolve cartas + baralho restante. */
export function draw(deck: Card[], count: number): { cards: Card[]; deck: Card[] } {
  const next = deck.slice();
  const cards: Card[] = [];
  for (let i = 0; i < count; i++) {
    const card = next.pop();
    if (card) cards.push(card);
  }
  return { cards, deck: next };
}

/**
 * Gerador pseudo-aleatorio com semente (mulberry32) — util para testes
 * deterministicos e para simulacoes reproduziveis.
 */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cria um baralho ja baralhado. */
export function freshShuffledDeck(rng: Rng = Math.random): Card[] {
  return shuffle(createDeck(), rng);
}

const RANK_NAMES: Record<Rank, string> = {
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "Valete",
  12: "Dama",
  13: "Rei",
  14: "As",
};

export function rankName(rank: Rank): string {
  return RANK_NAMES[rank];
}

const RANK_NAMES_PLURAL: Record<Rank, string> = {
  2: "Dois",
  3: "Treses",
  4: "Quatros",
  5: "Cincos",
  6: "Seises",
  7: "Setes",
  8: "Oitos",
  9: "Noves",
  10: "Dezes",
  11: "Valetes",
  12: "Damas",
  13: "Reis",
  14: "Ases",
};

/** Plural usado nos nomes de maos ("Par de Reis", "Trio de Ases"...). */
export function rankNamePlural(rank: Rank): string {
  return RANK_NAMES_PLURAL[rank];
}
