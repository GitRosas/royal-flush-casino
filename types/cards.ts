/**
 * Tipos base de cartas — partilhados por todos os jogos.
 * Rank usa valores numericos 2..14 (11=Valete, 12=Dama, 13=Rei, 14=As)
 * para facilitar comparacoes e avaliacao de maos.
 */

export type Suit = "hearts" | "diamonds" | "clubs" | "spades";

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  rank: Rank;
  suit: Suit;
}

export const SUITS: readonly Suit[] = ["spades", "hearts", "diamonds", "clubs"];

export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/** Naipes vermelhos (para colorir na UI). */
export const RED_SUITS: readonly Suit[] = ["hearts", "diamonds"];

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: "♠", // ♠
  hearts: "♥", // ♥
  diamonds: "♦", // ♦
  clubs: "♣", // ♣
};

/** Etiqueta curta do valor para mostrar na carta. */
export const RANK_LABEL: Record<Rank, string> = {
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  7: "7",
  8: "8",
  9: "9",
  10: "10",
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
};

export function cardId(card: Card): string {
  return `${card.rank}-${card.suit}`;
}

export function isRedSuit(suit: Suit): boolean {
  return suit === "hearts" || suit === "diamonds";
}
