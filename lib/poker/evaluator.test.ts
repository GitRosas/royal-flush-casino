import { describe, it, expect } from "vitest";
import type { Card, Rank, Suit } from "@/types/cards";
import {
  HandCategory,
  evaluate5,
  evaluateBest,
  compareScore,
} from "./evaluator";

// Helper: "Ah Kd Ts 9c 2h" -> Card[]
const RANK_MAP: Record<string, Rank> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  T: 10, J: 11, Q: 12, K: 13, A: 14,
};
const SUIT_MAP: Record<string, Suit> = {
  s: "spades", h: "hearts", d: "diamonds", c: "clubs",
};

function hand(str: string): Card[] {
  return str.trim().split(/\s+/).map((tok) => {
    const rank = RANK_MAP[tok[0].toUpperCase()];
    const suit = SUIT_MAP[tok[1].toLowerCase()];
    if (!rank || !suit) throw new Error(`carta invalida: ${tok}`);
    return { rank, suit };
  });
}

describe("evaluate5 — categorias", () => {
  it("Royal Flush", () => {
    expect(evaluate5(hand("Ah Kh Qh Jh Th")).category).toBe(HandCategory.StraightFlush);
  });
  it("Straight Flush (roda 5-high)", () => {
    const s = evaluate5(hand("5c 4c 3c 2c Ac"));
    expect(s.category).toBe(HandCategory.StraightFlush);
    expect(s.tiebreak[0]).toBe(5); // As conta como baixo
  });
  it("Quadra", () => {
    const s = evaluate5(hand("9h 9d 9s 9c 2h"));
    expect(s.category).toBe(HandCategory.FourOfAKind);
    expect(s.tiebreak).toEqual([9, 2]);
  });
  it("Full House", () => {
    const s = evaluate5(hand("Kh Kd Ks 4c 4h"));
    expect(s.category).toBe(HandCategory.FullHouse);
    expect(s.tiebreak).toEqual([13, 4]);
  });
  it("Cor (Flush)", () => {
    const s = evaluate5(hand("Ah Jh 9h 6h 3h"));
    expect(s.category).toBe(HandCategory.Flush);
    expect(s.tiebreak).toEqual([14, 11, 9, 6, 3]);
  });
  it("Sequencia normal", () => {
    const s = evaluate5(hand("8h 7d 6s 5c 4h"));
    expect(s.category).toBe(HandCategory.Straight);
    expect(s.tiebreak[0]).toBe(8);
  });
  it("Sequencia roda (A-2-3-4-5)", () => {
    const s = evaluate5(hand("Ah 2d 3s 4c 5h"));
    expect(s.category).toBe(HandCategory.Straight);
    expect(s.tiebreak[0]).toBe(5);
  });
  it("Trio", () => {
    const s = evaluate5(hand("7h 7d 7s Kc 2h"));
    expect(s.category).toBe(HandCategory.ThreeOfAKind);
    expect(s.tiebreak).toEqual([7, 13, 2]);
  });
  it("Dois Pares", () => {
    const s = evaluate5(hand("Jh Jd 4s 4c Ah"));
    expect(s.category).toBe(HandCategory.TwoPair);
    expect(s.tiebreak).toEqual([11, 4, 14]);
  });
  it("Par", () => {
    const s = evaluate5(hand("Th Td 9s 5c 2h"));
    expect(s.category).toBe(HandCategory.Pair);
    expect(s.tiebreak).toEqual([10, 9, 5, 2]);
  });
  it("Carta Alta", () => {
    const s = evaluate5(hand("Ah Kd 9s 5c 2h"));
    expect(s.category).toBe(HandCategory.HighCard);
    expect(s.tiebreak).toEqual([14, 13, 9, 5, 2]);
  });
});

describe("compareScore — desempates", () => {
  it("Quadra > Full House", () => {
    expect(
      compareScore(evaluate5(hand("9h 9d 9s 9c 2h")), evaluate5(hand("Kh Kd Ks 4c 4h"))),
    ).toBeGreaterThan(0);
  });
  it("Cor mais alta vence Cor mais baixa", () => {
    const a = evaluate5(hand("Ah Jh 9h 6h 3h"));
    const b = evaluate5(hand("Kh Jh 9h 6h 3h"));
    expect(compareScore(a, b)).toBeGreaterThan(0);
  });
  it("Par com kicker mais alto vence", () => {
    const a = evaluate5(hand("Th Td As 5c 2h"));
    const b = evaluate5(hand("Th Td Ks 5c 2h"));
    expect(compareScore(a, b)).toBeGreaterThan(0);
  });
  it("Empate exato => 0", () => {
    const a = evaluate5(hand("Th Td 9s 5c 2h"));
    const b = evaluate5(hand("Tc Ts 9d 5h 2d"));
    expect(compareScore(a, b)).toBe(0);
  });
  it("Sequencia ao Rei vence Sequencia ao 6", () => {
    const a = evaluate5(hand("Kh Qd Js Tc 9h"));
    const b = evaluate5(hand("6h 5d 4s 3c 2h"));
    expect(compareScore(a, b)).toBeGreaterThan(0);
  });
});

describe("evaluateBest — melhor de 7", () => {
  it("escolhe a cor entre 7 cartas", () => {
    const r = evaluateBest(hand("Ah Kh 9h 6h 3h 2s 7d"));
    expect(r.category).toBe(HandCategory.Flush);
    expect(r.cards).toHaveLength(5);
  });
  it("escolhe a sequencia escondida", () => {
    const r = evaluateBest(hand("9h 8d 7s 6c 5h Ad Kc"));
    expect(r.category).toBe(HandCategory.Straight);
    expect(r.tiebreak[0]).toBe(9);
  });
  it("Full House a partir de 7 cartas", () => {
    const r = evaluateBest(hand("Ah Ad As Kc Kd 2h 3s"));
    expect(r.category).toBe(HandCategory.FullHouse);
    expect(r.tiebreak).toEqual([14, 13]);
  });
  it("prefere quadra a full quando ambas possiveis", () => {
    const r = evaluateBest(hand("Ah Ad As Ac Kd Kh Ks"));
    expect(r.category).toBe(HandCategory.FourOfAKind);
  });
  it("Royal Flush detetado em 7 cartas", () => {
    const r = evaluateBest(hand("Ah Kh Qh Jh Th 2c 3d"));
    expect(r.category).toBe(HandCategory.StraightFlush);
    expect(r.name).toBe("Royal Flush");
  });
  it("nao confunde 5 cartas do mesmo naipe nao-consecutivas com straight flush", () => {
    const r = evaluateBest(hand("2h 4h 6h 8h Th Jc Qd"));
    expect(r.category).toBe(HandCategory.Flush);
  });
});
