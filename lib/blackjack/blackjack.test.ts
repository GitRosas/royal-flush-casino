import { describe, it, expect } from "vitest";
import type { Card, Rank, Suit } from "@/types/cards";
import {
  applyPlayerAction,
  createBlackjackState,
  handValue,
  startRound,
  totalWagered,
} from "./index";

const RANK_MAP: Record<string, Rank> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  T: 10, J: 11, Q: 12, K: 13, A: 14,
};
const SUIT_MAP: Record<string, Suit> = {
  s: "spades", h: "hearts", d: "diamonds", c: "clubs",
};

function c(tok: string): Card {
  return { rank: RANK_MAP[tok[0].toUpperCase()], suit: SUIT_MAP[(tok[1] ?? "s").toLowerCase()] };
}
function cards(str: string): Card[] {
  return str.trim().split(/\s+/).map(c);
}

/** Cria estado com um shoe "guionado": drawOrder[0] e a primeira carta a sair. */
function stateWith(drawOrder: Card[]): ReturnType<typeof createBlackjackState> {
  const s = createBlackjackState(6);
  // padding (sai por ultimo) + cartas guionadas em ordem inversa (pop tira do fim)
  const padding = cards("2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s 2s");
  s.shoe = [...padding, ...drawOrder.slice().reverse()];
  s.needsReshuffle = false;
  return s;
}

describe("handValue — soft/hard", () => {
  it("As + Rei = blackjack (21)", () => {
    const v = handValue(cards("Ah Ks"));
    expect(v.total).toBe(21);
    expect(v.isBlackjack).toBe(true);
    expect(v.soft).toBe(true);
  });
  it("As + 6 = soft 17", () => {
    const v = handValue(cards("Ah 6s"));
    expect(v.total).toBe(17);
    expect(v.soft).toBe(true);
  });
  it("As + 6 + 10 = hard 17", () => {
    const v = handValue(cards("Ah 6s Td"));
    expect(v.total).toBe(17);
    expect(v.soft).toBe(false);
  });
  it("As + As = soft 12", () => {
    const v = handValue(cards("Ah As"));
    expect(v.total).toBe(12);
    expect(v.soft).toBe(true);
  });
  it("10 + 10 + 2 = bust 22", () => {
    const v = handValue(cards("Th Td 2s"));
    expect(v.isBust).toBe(true);
  });
});

describe("pagamentos", () => {
  it("blackjack natural paga 3:2", () => {
    // jogador A,K ; dealer 9,5 (sem peek, sem BJ)
    let s = startRound(stateWith(cards("Ah 9s Kd 5c")), 100);
    expect(s.phase).toBe("done");
    expect(s.hands[0].outcome).toBe("blackjack");
    expect(s.hands[0].net).toBe(150); // 100 * 3/2
  });

  it("blackjack vs blackjack = push", () => {
    // jogador A,K ; dealer T (peek), hole A -> dealer BJ
    let s = startRound(stateWith(cards("Ah Ts Kd Ac")), 100);
    expect(s.phase).toBe("done");
    expect(s.hands[0].outcome).toBe("push");
    expect(s.roundNet).toBe(0);
  });

  it("vitoria normal paga 1:1", () => {
    // jogador T,9=19 ; dealer Q(up,ten->peek),6(hole)=16 ; dealer pede 2 ->18
    let s = startRound(stateWith(cards("Th Qs 9d 6c 2h")), 100);
    expect(s.phase).toBe("player");
    s = applyPlayerAction(s, "stand");
    expect(s.phase).toBe("done");
    expect(s.hands[0].outcome).toBe("win");
    expect(s.hands[0].net).toBe(100);
  });

  it("empate (push) devolve a aposta", () => {
    // jogador T,8=18 ; dealer 9(up),9(hole)=18
    let s = startRound(stateWith(cards("Th 9s 8d 9c")), 100);
    s = applyPlayerAction(s, "stand");
    expect(s.hands[0].outcome).toBe("push");
    expect(s.hands[0].net).toBe(0);
  });
});

describe("regra do dealer", () => {
  it("dealer fica em soft 17 (S17)", () => {
    // jogador T,7=17 ; dealer 6(up),A(hole)=soft17 -> fica
    let s = startRound(stateWith(cards("Th 6s 7d Ac")), 100);
    s = applyPlayerAction(s, "stand");
    expect(s.phase).toBe("done");
    expect(s.dealer).toHaveLength(2); // nao pediu mais cartas
    expect(handValue(s.dealer).total).toBe(17);
    expect(s.hands[0].outcome).toBe("push");
  });

  it("dealer pede ate 17 com mao baixa", () => {
    // dealer 5(up),6(hole)=11 -> pede ate >=17
    let s = startRound(stateWith(cards("Th 5s 9d 6c 5h Ks")), 100);
    s = applyPlayerAction(s, "stand"); // jogador 19
    expect(s.phase).toBe("done");
    // dealer 11 -> +5=16 -> +K(10)=26 bust
    expect(handValue(s.dealer).isBust).toBe(true);
    expect(s.hands[0].outcome).toBe("win");
  });
});

describe("seguro (insurance)", () => {
  it("seguro paga 2:1 quando o dealer tem blackjack", () => {
    // jogador T,9=19 ; dealer A(up),K(hole)=BJ
    let s = startRound(stateWith(cards("Th As 9d Kc")), 100);
    expect(s.insuranceOffered).toBe(true);
    s = applyPlayerAction(s, "insurance");
    expect(s.phase).toBe("done");
    expect(s.insuranceTaken).toBe(true);
    expect(s.insuranceBet).toBe(50);
    // perde a mao (-100) mas o seguro paga +100 -> net 0
    expect(s.roundNet).toBe(0);
    expect(totalWagered(s)).toBe(150);
  });

  it("recusar seguro e dealer sem BJ continua a jogada", () => {
    // dealer A(up), 9(hole) -> sem BJ
    let s = startRound(stateWith(cards("Th As 9d 9c")), 100);
    expect(s.insuranceOffered).toBe(true);
    s = applyPlayerAction(s, "decline-insurance");
    expect(s.phase).toBe("player");
    expect(s.insuranceTaken).toBe(false);
  });
});

describe("split", () => {
  it("dividir um par cria duas maos", () => {
    // jogador 8,8 ; dealer 9(up),7(hole) ; splits: A=8+T, B=8+T ; dealer pede ->...
    let s = startRound(stateWith(cards("8h 9s 8d 7c Td Th 2s")), 100);
    expect(s.phase).toBe("player");
    expect(getCanSplit(s)).toBe(true);
    s = applyPlayerAction(s, "split");
    expect(s.hands).toHaveLength(2);
    // joga ambas as maos
    s = applyPlayerAction(s, "stand"); // mao A (18)
    s = applyPlayerAction(s, "stand"); // mao B (18)
    expect(s.phase).toBe("done");
    expect(totalWagered(s)).toBe(200); // duas apostas de 100
  });

  it("dividir Ases da uma carta a cada mao", () => {
    // jogador A,A ; dealer 9(up),7(hole) ; A1->T, A2->T
    let s = startRound(stateWith(cards("Ah 9s Ad 7c Td Th")), 100);
    s = applyPlayerAction(s, "split");
    expect(s.phase).toBe("done"); // ases divididos: 1 carta cada, sem mais acoes
    expect(s.hands).toHaveLength(2);
    expect(s.hands[0].cards).toHaveLength(2);
    expect(s.hands[1].cards).toHaveLength(2);
  });
});

// helper local (evita importar getLegalActions so para isto)
function getCanSplit(s: ReturnType<typeof createBlackjackState>): boolean {
  const h = s.hands[s.activeHandIndex];
  return h.cards.length === 2 && h.cards[0].rank === h.cards[1].rank;
}
