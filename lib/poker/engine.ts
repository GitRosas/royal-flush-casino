import type { Card } from "@/types/cards";
import type {
  BotLevel,
  HandResult,
  LegalActions,
  PokerAction,
  PokerPlayer,
  PokerState,
  Pot,
  PotResultShare,
  Street,
} from "@/types/poker";
import { freshShuffledDeck, type Rng } from "@/lib/cards";
import { compareScore, evaluateBest, type EvaluatedHand } from "./evaluator";

/**
 * Motor de Texas Hold'em No Limit — funcoes puras (sem React).
 *
 * Convencoes:
 *  - streetBet: fichas comprometidas na ronda atual.
 *  - totalBet: fichas comprometidas na mao toda (base dos side pots).
 *  - currentBet: maior streetBet a igualar nesta ronda.
 *  - minRaise: tamanho minimo da proxima subida (incremento).
 *  - hasActed: o jogador ja agiu desde a ultima aposta/subida desta ronda.
 *
 * Uma ronda de aposta termina quando todos os jogadores "active" ja agiram e
 * igualaram o currentBet (a opcao do big blind sai naturalmente porque o BB
 * comeca com hasActed=false).
 */

export interface CreateTableOptions {
  humanName: string;
  humanChips: number;
  /** Numero de bots (3..5 tipicamente). */
  numBots: number;
  botLevel: BotLevel;
  smallBlind: number;
  bigBlind: number;
  botBuyIn: number;
}

const BOT_NAMES = ["Lúcia", "Tomás", "Sofia", "André", "Marta", "Rui", "Inês"];
const BOT_AVATARS = ["🦊", "🐯", "🦉", "🐺", "🦁", "🐗", "🦅"];

export function createPokerTable(opts: CreateTableOptions): PokerState {
  const players: PokerPlayer[] = [];
  // Humano no lugar 0 (em baixo na mesa).
  players.push({
    id: "human",
    name: opts.humanName || "Você",
    isHuman: true,
    avatar: "🧑",
    level: "advanced",
    stack: opts.humanChips,
    holeCards: [],
    streetBet: 0,
    totalBet: 0,
    status: opts.humanChips > 0 ? "active" : "busted",
    hasActed: false,
  });
  for (let i = 0; i < opts.numBots; i++) {
    players.push({
      id: `bot-${i + 1}`,
      name: BOT_NAMES[i % BOT_NAMES.length],
      isHuman: false,
      avatar: BOT_AVATARS[i % BOT_AVATARS.length],
      level: opts.botLevel,
      stack: opts.botBuyIn,
      holeCards: [],
      streetBet: 0,
      totalBet: 0,
      status: "active",
      hasActed: false,
    });
  }

  return {
    players,
    buttonIndex: 0,
    smallBlind: opts.smallBlind,
    bigBlind: opts.bigBlind,
    community: [],
    deck: [],
    street: "preflop",
    phase: "idle",
    pot: 0,
    pots: [],
    currentBet: 0,
    minRaise: opts.bigBlind,
    reopened: true,
    toActIndex: -1,
    lastAggressorIndex: null,
    actionLog: [],
    handNumber: 0,
    botLevel: opts.botLevel,
    botBuyIn: opts.botBuyIn,
    logSeq: 1,
  };
}

// ---------------------------------------------------------------------------
// Helpers de clonagem / log
// ---------------------------------------------------------------------------

function clone(state: PokerState): PokerState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, holeCards: p.holeCards.slice() })),
    community: state.community.slice(),
    deck: state.deck.slice(),
    pots: state.pots.map((p) => ({ ...p, eligiblePlayerIds: p.eligiblePlayerIds.slice() })),
    actionLog: state.actionLog.slice(),
    result: state.result
      ? { ...state.result, shares: state.result.shares.map((s) => ({ ...s })) }
      : undefined,
  };
}

function log(state: PokerState, player: PokerPlayer | null, text: string) {
  state.actionLog.push({
    id: state.logSeq++,
    playerId: player?.id ?? "system",
    playerName: player?.name ?? "Mesa",
    text,
    street: state.street,
  });
  if (state.actionLog.length > 50) {
    state.actionLog = state.actionLog.slice(-50);
  }
}

function fmt(n: number): string {
  return n.toLocaleString("pt-PT");
}

// ---------------------------------------------------------------------------
// Ordem dos lugares / utilitarios
// ---------------------------------------------------------------------------

function clockwiseFrom(start: number, n: number): number[] {
  const order: number[] = [];
  for (let i = 0; i < n; i++) order.push((start + i) % n);
  return order;
}

function occupiedAfter(state: PokerState, startExclusive: number): number[] {
  const n = state.players.length;
  return clockwiseFrom((startExclusive + 1) % n, n).filter(
    (i) => state.players[i].status === "active",
  );
}

/** Conta jogadores que ainda disputam a mao (nao folded/busted). */
function contenders(state: PokerState): PokerPlayer[] {
  return state.players.filter((p) => p.status === "active" || p.status === "all-in");
}

function recomputePot(state: PokerState) {
  state.pot = state.players.reduce((sum, p) => sum + p.totalBet, 0);
}

// ---------------------------------------------------------------------------
// Inicio de mao
// ---------------------------------------------------------------------------

export function startHand(state: PokerState, rng: Rng = Math.random): PokerState {
  const s = clone(state);
  const n = s.players.length;

  // Reset por mao + recompra automatica dos bots sem fichas.
  for (const p of s.players) {
    p.holeCards = [];
    p.streetBet = 0;
    p.totalBet = 0;
    p.hasActed = false;
    p.lastAction = undefined;
    p.showdownLabel = undefined;
    if (!p.isHuman && p.stack <= 0) {
      p.stack = s.botBuyIn; // recompra: a mesa mantem-se cheia
    }
    p.status = p.stack > 0 ? "active" : "busted";
  }

  const occupiedCount = s.players.filter((p) => p.status === "active").length;
  if (occupiedCount < 2) {
    // Sem jogadores suficientes (ex.: humano sem fichas). Mantem idle.
    s.phase = "idle";
    s.toActIndex = -1;
    return s;
  }

  // Roda o botao para o proximo lugar ocupado.
  s.buttonIndex = occupiedAfter(s, s.buttonIndex)[0] ?? s.buttonIndex;

  s.community = [];
  s.deck = freshShuffledDeck(rng);
  s.street = "preflop";
  s.phase = "betting";
  s.pots = [];
  s.result = undefined;
  s.currentBet = 0;
  s.minRaise = s.bigBlind;
  s.reopened = true;
  s.lastAggressorIndex = null;
  s.handNumber += 1;

  const afterButton = occupiedAfter(s, s.buttonIndex); // [sb, bb, ..., button]
  let sbIndex: number;
  let bbIndex: number;
  let firstToAct: number;

  if (afterButton.length === 2) {
    // Heads-up: o botao e small blind e age primeiro no pre-flop.
    sbIndex = s.buttonIndex;
    bbIndex = afterButton[0];
    firstToAct = s.buttonIndex;
  } else {
    sbIndex = afterButton[0];
    bbIndex = afterButton[1];
    firstToAct = afterButton[2 % afterButton.length];
  }

  // Distribuir cartas (2 a cada jogador em jogo), comecando a esquerda do botao.
  for (let round = 0; round < 2; round++) {
    for (const idx of afterButton) {
      const card = s.deck.pop() as Card;
      s.players[idx].holeCards.push(card);
    }
  }

  // Postar blinds.
  postBlind(s, sbIndex, s.smallBlind);
  postBlind(s, bbIndex, s.bigBlind);
  log(s, s.players[sbIndex], `paga small blind ${fmt(s.players[sbIndex].streetBet)}`);
  log(s, s.players[bbIndex], `paga big blind ${fmt(s.players[bbIndex].streetBet)}`);

  s.currentBet = Math.max(...s.players.map((p) => p.streetBet));
  s.lastAggressorIndex = bbIndex;
  s.toActIndex = firstToAct;
  recomputePot(s);

  // Caso raro: blinds deixaram <2 jogadores aptos a agir -> resolve direto.
  advance(s, rng);
  return s;
}

function postBlind(s: PokerState, index: number, amount: number) {
  const p = s.players[index];
  const post = Math.min(amount, p.stack);
  p.stack -= post;
  p.streetBet += post;
  p.totalBet += post;
  if (p.stack === 0) p.status = "all-in";
}

// ---------------------------------------------------------------------------
// Acoes legais
// ---------------------------------------------------------------------------

export function getLegalActions(state: PokerState): LegalActions {
  const p = state.players[state.toActIndex];
  if (!p || p.status !== "active") {
    return {
      canFold: false,
      canCheck: false,
      canCall: false,
      callAmount: 0,
      canBet: false,
      canRaise: false,
      minRaiseTo: 0,
      maxRaiseTo: 0,
    };
  }

  const toCall = Math.max(0, state.currentBet - p.streetBet);
  const maxRaiseTo = p.streetBet + p.stack; // all-in
  const callAmount = Math.min(toCall, p.stack);

  const canCheck = toCall === 0;
  const canCall = toCall > 0 && p.stack > 0;

  // A ronda esta reaberta para este jogador? (apos all-in curto, quem ja agiu
  // nao pode voltar a subir; quem ainda nao agiu mantem todas as opcoes.)
  const mayReopen = state.reopened || !p.hasActed;

  // Apostar so se ainda nao ha aposta na ronda; subir caso contrario.
  const canBet = state.currentBet === 0 && p.stack > 0;
  const canRaise = mayReopen && state.currentBet > 0 && maxRaiseTo > state.currentBet;

  let minRaiseTo = 0;
  if (canBet) {
    minRaiseTo = Math.min(maxRaiseTo, Math.max(state.bigBlind, 1));
  } else if (canRaise) {
    minRaiseTo = Math.min(maxRaiseTo, state.currentBet + state.minRaise);
  }

  return {
    canFold: true,
    canCheck,
    canCall,
    callAmount,
    canBet,
    canRaise,
    minRaiseTo,
    maxRaiseTo,
  };
}

// ---------------------------------------------------------------------------
// Aplicar acao
// ---------------------------------------------------------------------------

/** Move fichas do jogador ate atingir um streetBet alvo (cap no all-in). */
function commitTo(p: PokerPlayer, target: number): number {
  const max = p.streetBet + p.stack;
  const finalBet = Math.min(target, max);
  const delta = finalBet - p.streetBet;
  p.stack -= delta;
  p.streetBet += delta;
  p.totalBet += delta;
  if (p.stack === 0) p.status = "all-in";
  return delta;
}

export function applyAction(
  state: PokerState,
  action: PokerAction,
  rng: Rng = Math.random,
): PokerState {
  if (state.phase !== "betting") return state;
  const s = clone(state);
  const idx = s.toActIndex;
  const p = s.players[idx];
  if (!p || p.status !== "active") return s;

  const currentBetBefore = s.currentBet;
  const toCall = Math.max(0, s.currentBet - p.streetBet);

  switch (action.type) {
    case "fold": {
      p.status = "folded";
      p.hasActed = true;
      p.lastAction = "fold";
      log(s, p, "desiste (fold)");
      break;
    }
    case "check": {
      // Se ha algo a pagar, trata como call por seguranca.
      if (toCall > 0) {
        commitTo(p, s.currentBet);
        p.lastAction = p.stack === 0 ? "all-in" : "call";
        log(s, p, p.stack === 0 ? "vai all-in (call)" : `iguala ${fmt(toCall)}`);
      } else {
        p.lastAction = "check";
        log(s, p, "passa (check)");
      }
      p.hasActed = true;
      break;
    }
    case "call": {
      const delta = commitTo(p, s.currentBet);
      p.hasActed = true;
      p.lastAction = p.stack === 0 ? "all-in" : "call";
      log(
        s,
        p,
        p.stack === 0 ? `vai all-in com ${fmt(delta)}` : `iguala ${fmt(delta)}`,
      );
      break;
    }
    case "bet":
    case "raise":
    case "all-in": {
      // Quem ja agiu nao pode subir se a ronda nao foi reaberta (all-in curto).
      const mayReopen = s.reopened || !p.hasActed;
      let target =
        action.type === "all-in"
          ? p.streetBet + p.stack
          : Math.max(action.amount ?? 0, 0);
      if (!mayReopen && target > s.currentBet) {
        target = s.currentBet; // subida ilegal -> trata como call (defesa em profundidade)
      }

      // Um all-in que nao chega a igualar o currentBet conta como call all-in.
      if (target <= s.currentBet) {
        const delta = commitTo(p, s.currentBet);
        p.hasActed = true;
        p.lastAction = p.stack === 0 ? "all-in" : "call";
        log(s, p, `vai all-in com ${fmt(delta)} (call)`);
        break;
      }

      commitTo(p, target);
      const raiseSize = p.streetBet - currentBetBefore;
      s.currentBet = p.streetBet;

      const isBet = currentBetBefore === 0;
      // Subida "completa": reabre a ronda (todos voltam a poder agir).
      // Um all-in curto (< minRaise) NAO reabre para quem ja igualou.
      const fullRaise = isBet || raiseSize >= s.minRaise;
      s.reopened = fullRaise;
      if (fullRaise) {
        s.minRaise = Math.max(raiseSize, s.bigBlind);
        for (const o of s.players) {
          if (o.status === "active" && o.id !== p.id) o.hasActed = false;
        }
        s.lastAggressorIndex = idx;
      }
      p.hasActed = true;
      p.lastAction = p.stack === 0 ? "all-in" : isBet ? "bet" : "raise";

      const verb = p.stack === 0 ? "vai all-in" : isBet ? "aposta" : "sobe para";
      log(s, p, `${verb} ${fmt(p.streetBet)}`);
      break;
    }
  }

  recomputePot(s);
  advance(s, rng);
  return s;
}

// ---------------------------------------------------------------------------
// Progressao (rondas, streets, showdown)
// ---------------------------------------------------------------------------

function isBettingRoundComplete(state: PokerState): boolean {
  const active = state.players.filter((p) => p.status === "active");
  if (active.length === 0) return true;
  return active.every((p) => p.hasActed && p.streetBet === state.currentBet);
}

function nextActorIndex(state: PokerState, fromIndex: number): number {
  const n = state.players.length;
  for (let step = 1; step <= n; step++) {
    const i = (fromIndex + step) % n;
    const p = state.players[i];
    if (p.status === "active" && !(p.hasActed && p.streetBet === state.currentBet)) {
      return i;
    }
  }
  return -1;
}

function firstActiveAfterButton(state: PokerState): number {
  const after = occupiedAfter(state, state.buttonIndex);
  return after.length > 0 ? after[0] : -1;
}

function dealNextStreet(state: PokerState) {
  if (state.street === "preflop") {
    for (let i = 0; i < 3; i++) state.community.push(state.deck.pop() as Card);
    state.street = "flop";
  } else if (state.street === "flop") {
    state.community.push(state.deck.pop() as Card);
    state.street = "turn";
  } else if (state.street === "turn") {
    state.community.push(state.deck.pop() as Card);
    state.street = "river";
  }
}

function resetForNewStreet(state: PokerState) {
  for (const p of state.players) {
    p.streetBet = 0;
    if (p.status === "active") p.hasActed = false;
    p.lastAction = undefined;
  }
  state.currentBet = 0;
  state.minRaise = state.bigBlind;
  state.reopened = true;
  state.lastAggressorIndex = null;
}

/** Resolve a mao depois de cada acao: avanca rondas/streets ou vai a showdown. */
function advance(state: PokerState, _rng: Rng) {
  // Loop necessario porque varias streets podem correr automaticamente
  // quando ninguem mais pode agir (todos all-in menos um).
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (contenders(state).length <= 1) {
      endHandByFold(state);
      return;
    }

    if (!isBettingRoundComplete(state)) {
      const next = nextActorIndex(state, state.toActIndex);
      if (next !== -1) {
        state.toActIndex = next;
        return;
      }
    }

    // Ronda completa.
    if (state.street === "river") {
      goToShowdown(state);
      return;
    }

    dealNextStreet(state);
    resetForNewStreet(state);
    log(state, null, streetLabel(state.street));

    const stillActing = state.players.filter((p) => p.status === "active").length;
    if (stillActing >= 2) {
      state.toActIndex = firstActiveAfterButton(state);
      return; // espera pela acao
    }
    // Menos de 2 podem agir -> sem aposta nesta street; continua a distribuir.
  }
}

function streetLabel(street: Street): string {
  switch (street) {
    case "flop":
      return "— Flop —";
    case "turn":
      return "— Turn —";
    case "river":
      return "— River —";
    default:
      return "";
  }
}

// ---------------------------------------------------------------------------
// Side pots
// ---------------------------------------------------------------------------

export function buildPots(players: PokerPlayer[]): Pot[] {
  let remaining = players
    .filter((p) => p.totalBet > 0)
    .map((p) => ({ id: p.id, amount: p.totalBet, folded: p.status === "folded" }));

  const pots: Pot[] = [];
  while (remaining.length > 0) {
    const min = Math.min(...remaining.map((r) => r.amount));
    const amount = min * remaining.length;
    const eligible = remaining.filter((r) => !r.folded).map((r) => r.id);
    pots.push({ amount, eligiblePlayerIds: eligible, label: "" });
    remaining = remaining
      .map((r) => ({ ...r, amount: r.amount - min }))
      .filter((r) => r.amount > 0);
  }

  // Funde potes consecutivos com o mesmo conjunto de elegiveis.
  const merged: Pot[] = [];
  for (const pot of pots) {
    const prev = merged[merged.length - 1];
    if (prev && sameSet(prev.eligiblePlayerIds, pot.eligiblePlayerIds)) {
      prev.amount += pot.amount;
    } else {
      merged.push(pot);
    }
  }

  merged.forEach((pot, i) => {
    pot.label = i === 0 ? "Pote principal" : `Side pot ${i}`;
  });
  return merged;
}

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((x) => setB.has(x));
}

// ---------------------------------------------------------------------------
// Showdown e pagamento
// ---------------------------------------------------------------------------

function goToShowdown(state: PokerState) {
  state.street = "showdown";
  state.phase = "showdown";

  const live = contenders(state); // nao folded
  const evals = new Map<string, EvaluatedHand>();
  for (const p of live) {
    const hand = evaluateBest([...p.holeCards, ...state.community]);
    evals.set(p.id, hand);
    p.showdownLabel = hand.name;
  }

  payout(state, evals);
}

function endHandByFold(state: PokerState) {
  // Um unico jogador resta -> ganha tudo (sem revelar cartas).
  const winner = contenders(state)[0];
  const total = state.players.reduce((sum, p) => sum + p.totalBet, 0);

  const netByPlayer: Record<string, number> = {};
  for (const p of state.players) netByPlayer[p.id] = -p.totalBet;

  if (winner) {
    winner.stack += total;
    netByPlayer[winner.id] = (netByPlayer[winner.id] ?? 0) + total;
  }

  state.pots = buildPots(state.players);
  state.result = {
    shares: winner
      ? [
          {
            potLabel: "Pote",
            amount: total,
            winnerIds: [winner.id],
            winnerNames: [winner.name],
            handLabel: "",
          },
        ]
      : [],
    netByPlayer,
    revealed: {},
    wonByFold: true,
  };
  if (winner) log(state, winner, `ganha o pote de ${fmt(total)} (todos desistiram)`);

  finishHand(state);
}

function payout(state: PokerState, evals: Map<string, EvaluatedHand>) {
  const pots = buildPots(state.players);
  state.pots = pots;

  const netByPlayer: Record<string, number> = {};
  for (const p of state.players) netByPlayer[p.id] = -p.totalBet;

  const revealed: Record<string, string> = {};
  for (const [id, hand] of evals) revealed[id] = hand.name;

  const shares: PotResultShare[] = [];

  for (const pot of pots) {
    const eligible = pot.eligiblePlayerIds
      .map((id) => state.players.find((p) => p.id === id)!)
      .filter((p) => p && p.status !== "folded");

    if (eligible.length === 0) continue;

    // Melhor mao entre os elegiveis.
    let best: EvaluatedHand | null = null;
    for (const p of eligible) {
      const h = evals.get(p.id)!;
      if (!best || compareScore(h, best) > 0) best = h;
    }
    const winners = eligible.filter((p) => compareScore(evals.get(p.id)!, best!) === 0);

    // Ordena vencedores por posicao (esquerda do botao recebe a ficha extra).
    const order = clockwiseFrom((state.buttonIndex + 1) % state.players.length, state.players.length);
    winners.sort((a, b) => order.indexOf(stateIndex(state, a.id)) - order.indexOf(stateIndex(state, b.id)));

    const baseShare = Math.floor(pot.amount / winners.length);
    const remainder = pot.amount - baseShare * winners.length;

    winners.forEach((w, i) => {
      const amt = baseShare + (i < remainder ? 1 : 0);
      w.stack += amt;
      netByPlayer[w.id] = (netByPlayer[w.id] ?? 0) + amt;
    });

    shares.push({
      potLabel: pot.label,
      amount: pot.amount,
      winnerIds: winners.map((w) => w.id),
      winnerNames: winners.map((w) => w.name),
      handLabel: best!.name,
    });
    const names = winners.map((w) => w.name).join(", ");
    log(state, null, `${pot.label}: ${names} ganha ${fmt(pot.amount)} (${best!.name})`);
  }

  state.result = { shares, netByPlayer, revealed, wonByFold: false };
  finishHand(state);
}

function stateIndex(state: PokerState, id: string): number {
  return state.players.findIndex((p) => p.id === id);
}

function finishHand(state: PokerState) {
  state.phase = "handComplete";
  state.toActIndex = -1;

  // Pote de exibicao = total contestado nesta mao (as fichas ja foram para
  // os stacks dos vencedores na altura do pagamento).
  state.pot = state.players.reduce((sum, p) => sum + p.totalBet, 0);

  for (const p of state.players) {
    // Limpa compromissos: as fichas em jogo ja regressaram aos stacks.
    p.streetBet = 0;
    p.totalBet = 0;
    // Marca quem ficou sem fichas (recompra automatica na proxima mao).
    if (p.stack <= 0 && p.status !== "folded") p.status = "busted";
  }
}

/** Indice do humano (conveniencia para a UI). */
export function humanIndex(state: PokerState): number {
  return state.players.findIndex((p) => p.isHuman);
}
