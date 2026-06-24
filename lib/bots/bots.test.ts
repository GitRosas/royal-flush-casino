import { describe, it, expect } from "vitest";
import { seededRng } from "@/lib/cards";
import { applyAction, createPokerTable, startHand } from "@/lib/poker/engine";
import { decideBotAction } from "./index";
import type { BotLevel } from "@/types/poker";

function simulateGame(level: BotLevel, hands: number, seed: number) {
  let s = createPokerTable({
    humanName: "Bot Humano",
    humanChips: 6000,
    numBots: 4,
    botLevel: level,
    smallBlind: 25,
    bigBlind: 50,
    botBuyIn: 5000,
  });
  // Todos os lugares decididos por bots (inclui o "humano") para testar a IA local.
  s.players.forEach((p) => (p.level = level));
  const rng = seededRng(seed);

  for (let h = 0; h < hands; h++) {
    s = startHand(s, rng);
    if (s.phase !== "betting") continue;
    // Conservacao DENTRO da mao: fichas em jogo = stacks + comprometido em pote.
    const chips = (st: typeof s) =>
      st.players.reduce((sum, p) => sum + p.stack + p.totalBet, 0);
    const startTotal = chips(s);
    let guard = 0;
    while (s.phase === "betting" && guard++ < 1000) {
      const action = decideBotAction(s, rng);
      s = applyAction(s, action, rng);
    }
    expect(s.phase).toBe("handComplete");
    expect(chips(s)).toBe(startTotal);
  }
  return s;
}

describe("bots — jogadas coerentes e legais", () => {
  for (const level of ["beginner", "intermediate", "advanced"] as BotLevel[]) {
    it(`nivel ${level}: 12 maos sem erros e fichas conservadas`, () => {
      const s = simulateGame(level, 12, 4242);
      expect(s.handNumber).toBeGreaterThan(0);
    });
  }

  it("nivel pro usa logica avancada como fallback (offline)", () => {
    // Nao deve lancar nem produzir acoes ilegais.
    const s = simulateGame("pro", 6, 777);
    expect(s.phase).toBe("handComplete");
  });
});

describe("pre-flop — abertura e fold do big blind", () => {
  function preflopState(level: BotLevel) {
    const s = createPokerTable({
      humanName: "Eu",
      humanChips: 10000,
      numBots: 3,
      botLevel: level,
      smallBlind: 25,
      bigBlind: 50,
      botBuyIn: 5000,
    });
    s.phase = "betting";
    s.street = "preflop";
    s.reopened = true;
    return s;
  }

  it("o big blind desiste de lixo (7-2o) perante uma subida", () => {
    const s = preflopState("advanced");
    s.currentBet = 300; // alguem subiu
    s.minRaise = 250;
    s.pot = 450;
    const idx = s.players.findIndex((p) => p.id === "bot-1");
    s.toActIndex = idx;
    s.players[idx].holeCards = [
      { rank: 7, suit: "spades" },
      { rank: 2, suit: "hearts" },
    ];
    s.players[idx].streetBet = 50; // tinha posto o big blind
    s.players[idx].hasActed = false;
    s.players[idx].stack = 4950;
    s.players[idx].status = "active";

    expect(decideBotAction(s, seededRng(3)).type).toBe("fold");
  });

  it("um bot abre o pré-flop (raise) com mão forte (AA)", () => {
    const s = preflopState("advanced");
    s.currentBet = 50; // ainda ao nivel do big blind (sem subida)
    s.minRaise = 50;
    s.pot = 75;
    const idx = s.players.findIndex((p) => p.id === "bot-2");
    s.toActIndex = idx;
    s.players[idx].holeCards = [
      { rank: 14, suit: "spades" },
      { rank: 14, suit: "hearts" },
    ];
    s.players[idx].streetBet = 0;
    s.players[idx].hasActed = false;
    s.players[idx].stack = 5000;
    s.players[idx].status = "active";

    const action = decideBotAction(s, seededRng(5));
    expect(["raise", "bet", "all-in"]).toContain(action.type);
  });
});
