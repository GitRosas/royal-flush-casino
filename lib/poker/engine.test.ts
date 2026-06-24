import { describe, it, expect } from "vitest";
import type { PokerPlayer, PokerState } from "@/types/poker";
import { seededRng } from "@/lib/cards";
import {
  applyAction,
  buildPots,
  createPokerTable,
  getLegalActions,
  startHand,
} from "./engine";

function mkPlayer(id: string, totalBet: number, folded = false): PokerPlayer {
  return {
    id,
    name: id,
    isHuman: false,
    avatar: "x",
    level: "advanced",
    stack: 0,
    holeCards: [],
    streetBet: 0,
    totalBet,
    status: folded ? "folded" : "all-in",
    hasActed: true,
  };
}

describe("buildPots — side pots", () => {
  it("um all-in curto cria pote principal + side pot", () => {
    const pots = buildPots([
      mkPlayer("A", 100),
      mkPlayer("B", 300),
      mkPlayer("C", 300),
    ]);
    expect(pots).toHaveLength(2);
    expect(pots[0].amount).toBe(300); // 100 x3
    expect(new Set(pots[0].eligiblePlayerIds)).toEqual(new Set(["A", "B", "C"]));
    expect(pots[1].amount).toBe(400); // 200 x2
    expect(new Set(pots[1].eligiblePlayerIds)).toEqual(new Set(["B", "C"]));
  });

  it("fichas de quem desiste entram no pote mas nao dao elegibilidade", () => {
    const pots = buildPots([
      mkPlayer("A", 50, true), // folded
      mkPlayer("B", 200),
      mkPlayer("C", 200),
    ]);
    const total = pots.reduce((s, p) => s + p.amount, 0);
    expect(total).toBe(450);
    // A nunca elegivel
    expect(pots.some((p) => p.eligiblePlayerIds.includes("A"))).toBe(false);
  });

  it("tres niveis de all-in geram tres potes", () => {
    const pots = buildPots([
      mkPlayer("A", 100),
      mkPlayer("B", 200),
      mkPlayer("C", 500),
    ]);
    expect(pots).toHaveLength(3);
    expect(pots[0].amount).toBe(300); // 100x3
    expect(pots[1].amount).toBe(200); // 100x2 (B,C)
    expect(pots[2].amount).toBe(300); // 300x1 (C) -> C recupera
    expect(pots.reduce((s, p) => s + p.amount, 0)).toBe(800);
  });
});

describe("reabertura apos all-in curto", () => {
  function tableToAct() {
    const t = createPokerTable({
      humanName: "Eu",
      humanChips: 10000,
      numBots: 3,
      botLevel: "advanced",
      smallBlind: 25,
      bigBlind: 50,
      botBuyIn: 5000,
    });
    // Cenario: currentBet 150 (subida completa anterior), minRaise 80.
    t.phase = "betting";
    t.street = "flop";
    t.toActIndex = 0;
    t.currentBet = 150;
    t.minRaise = 80;
    t.players[0].status = "active";
    t.players[0].stack = 1000;
    t.players[0].streetBet = 100;
    t.players[0].hasActed = true;
    return t;
  }

  it("quem ja agiu NAO pode subir se a ronda nao foi reaberta (all-in curto)", () => {
    const t = tableToAct();
    t.reopened = false;
    const legal = getLegalActions(t);
    expect(legal.canRaise).toBe(false);
    expect(legal.canCall).toBe(true);
  });

  it("quem ainda NAO agiu pode subir mesmo sem reabertura", () => {
    const t = tableToAct();
    t.reopened = false;
    t.players[0].hasActed = false;
    expect(getLegalActions(t).canRaise).toBe(true);
  });

  it("com a ronda reaberta (subida completa) pode subir", () => {
    const t = tableToAct();
    t.reopened = true;
    expect(getLegalActions(t).canRaise).toBe(true);
  });

  it("applyAction converte uma subida ilegal em call", () => {
    const t = tableToAct();
    t.reopened = false; // quem ja agiu nao pode subir
    const after = applyAction(t, { type: "raise", amount: 400 });
    // O jogador 0 nao sobe para 400; iguala 150 (streetBet final 150).
    const me = after.players.find((p) => p.id === "human")!;
    expect(me.streetBet).toBe(150);
    expect(after.currentBet).toBe(150);
  });
});

/** Conduz uma mao ate ao fim com politica simples (check senao call). */
function playOutPassively(state: PokerState): PokerState {
  let s = state;
  let guard = 0;
  while (s.phase === "betting" && guard++ < 500) {
    const legal = getLegalActions(s);
    if (legal.canCheck) {
      s = applyAction(s, { type: "check" });
    } else if (legal.canCall) {
      s = applyAction(s, { type: "call" });
    } else {
      s = applyAction(s, { type: "fold" });
    }
  }
  return s;
}

describe("fluxo completo da mao", () => {
  it("uma mao passiva chega ao showdown e conserva as fichas", () => {
    const table = createPokerTable({
      humanName: "Eu",
      humanChips: 10000,
      numBots: 4,
      botLevel: "advanced",
      smallBlind: 25,
      bigBlind: 50,
      botBuyIn: 5000,
    });
    const initialTotal =
      table.players.reduce((s, p) => s + p.stack, 0);

    let s = startHand(table, seededRng(12345));
    s = playOutPassively(s);

    expect(s.phase).toBe("handComplete");
    const finalTotal = s.players.reduce((sum, p) => sum + p.stack, 0);
    expect(finalTotal).toBe(initialTotal); // nenhuma ficha criada/destruida
    expect(s.result).toBeDefined();
  });

  it("varias maos seguidas mantem o total de fichas", () => {
    let s = createPokerTable({
      humanName: "Eu",
      humanChips: 8000,
      numBots: 3,
      botLevel: "advanced",
      smallBlind: 25,
      bigBlind: 50,
      botBuyIn: 5000,
    });
    const rng = seededRng(99);

    for (let hand = 0; hand < 8; hand++) {
      s = startHand(s, rng);
      if (s.phase !== "betting") continue;
      // Conservacao dentro da mao: fichas em jogo = stacks + comprometido em pote.
      const chips = (st: typeof s) =>
        st.players.reduce((sum, p) => sum + p.stack + p.totalBet, 0);
      const startTotal = chips(s);
      s = playOutPassively(s);
      expect(chips(s)).toBe(startTotal);
    }
  });

  it("se todos desistem menos um, ganha por fold sem revelar", () => {
    const table = createPokerTable({
      humanName: "Eu",
      humanChips: 10000,
      numBots: 3,
      botLevel: "advanced",
      smallBlind: 25,
      bigBlind: 50,
      botBuyIn: 5000,
    });
    let s = startHand(table, seededRng(7));
    let guard = 0;
    // Toda a gente desiste exceto quem nao pode (BB acaba por ficar sozinho).
    while (s.phase === "betting" && guard++ < 50) {
      const legal = getLegalActions(s);
      if (legal.canCheck) {
        s = applyAction(s, { type: "check" });
      } else {
        s = applyAction(s, { type: "fold" });
      }
    }
    expect(s.phase).toBe("handComplete");
    if (s.result?.wonByFold) {
      expect(Object.keys(s.result.revealed)).toHaveLength(0);
    }
  });
});
