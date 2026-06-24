import type { Card } from "@/types/cards";
import type {
  BlackjackHandValue,
  BlackjackLegalActions,
  BlackjackState,
  PlayerHand,
} from "@/types/blackjack";
import { createShoe, shuffle, type Rng } from "@/lib/cards";

/**
 * Motor de Blackjack — funcoes puras (sem React).
 *
 * Regras de casino implementadas:
 *  - Shoe com varios baralhos (default 6) e reembaralhamento por penetracao.
 *  - Dealer pede ate 17 e fica (fica em soft 17 — regra "S17").
 *  - Blackjack natural paga 3:2; vitoria normal 1:1; push devolve a aposta.
 *  - Hit / Stand / Double Down / Split / Insurance (dealer com As a mostra).
 *  - Calculo correto de totais soft/hard (As = 1 ou 11).
 */

const DEFAULT_DECKS = 6;

/** Valor de uma mao, com deteccao de soft/blackjack/bust. */
export function handValue(cards: Card[]): BlackjackHandValue {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 14) {
      aces++;
      total += 11;
    } else {
      total += Math.min(c.rank, 10); // 10,J,Q,K -> 10
    }
  }
  // Reduz Ases de 11 para 1 enquanto rebentar.
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return {
    total,
    soft: aces > 0,
    isBlackjack: cards.length === 2 && total === 21,
    isBust: total > 21,
  };
}

export function createBlackjackState(numDecks = DEFAULT_DECKS): BlackjackState {
  // Reembaralha quando resta ~25% do shoe (ou seja, ~75% de penetracao).
  const reshuffleAt = Math.floor(numDecks * 52 * 0.25);
  return {
    shoe: [],
    numDecks,
    reshuffleAt,
    needsReshuffle: true,
    phase: "betting",
    baseBet: 0,
    hands: [],
    activeHandIndex: 0,
    dealer: [],
    dealerHoleHidden: true,
    insuranceOffered: false,
    insuranceTaken: false,
    insuranceBet: 0,
    message: "",
    roundNet: 0,
    roundResolved: false,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clone(state: BlackjackState): BlackjackState {
  return {
    ...state,
    shoe: state.shoe.slice(),
    dealer: state.dealer.slice(),
    hands: state.hands.map((h) => ({ ...h, cards: h.cards.slice() })),
  };
}

function ensureShoe(state: BlackjackState, rng: Rng) {
  if (state.needsReshuffle || state.shoe.length < 15) {
    state.shoe = shuffle(createShoe(state.numDecks), rng);
    state.needsReshuffle = false;
  }
}

function drawOne(state: BlackjackState, rng: Rng): Card {
  if (state.shoe.length === 0) {
    state.shoe = shuffle(createShoe(state.numDecks), rng);
  }
  return state.shoe.pop() as Card;
}

function newHand(cards: Card[], bet: number, fromSplit = false): PlayerHand {
  return {
    cards,
    bet,
    done: false,
    isDoubled: false,
    fromSplit,
    splitAces: false,
    outcome: "pending",
    net: 0,
  };
}

/** Total apostado na ronda (todas as maos + seguro). */
export function totalWagered(state: BlackjackState): number {
  return state.hands.reduce((s, h) => s + h.bet, 0) + state.insuranceBet;
}

// ---------------------------------------------------------------------------
// Inicio de ronda
// ---------------------------------------------------------------------------

export function startRound(
  state: BlackjackState,
  bet: number,
  rng: Rng = Math.random,
): BlackjackState {
  const s = clone(state);
  ensureShoe(s, rng);

  s.baseBet = bet;
  s.hands = [newHand([], bet)];
  s.dealer = [];
  s.dealerHoleHidden = true;
  s.activeHandIndex = 0;
  s.insuranceOffered = false;
  s.insuranceTaken = false;
  s.insuranceBet = 0;
  s.message = "";
  s.roundNet = 0;
  s.roundResolved = false;

  // Distribuicao alternada: jogador, dealer (a mostra), jogador, dealer (tapada).
  s.hands[0].cards.push(drawOne(s, rng));
  s.dealer.push(drawOne(s, rng));
  s.hands[0].cards.push(drawOne(s, rng));
  s.dealer.push(drawOne(s, rng));

  afterDeal(s, rng);
  return s;
}

function afterDeal(state: BlackjackState, rng: Rng) {
  const up = state.dealer[0];
  const upIsAce = up.rank === 14;
  const upIsTen = up.rank >= 10 && up.rank !== 14;

  if (upIsAce) {
    // Oferece seguro; o "peek" so acontece apos a decisao do jogador.
    state.insuranceOffered = true;
    state.phase = "player";
    return;
  }

  if (upIsTen && handValue(state.dealer).isBlackjack) {
    dealerRevealAndSettle(state); // dealer tem blackjack natural
    return;
  }

  if (handValue(state.hands[0].cards).isBlackjack) {
    dealerRevealAndSettle(state); // jogador tem natural, dealer nao
    return;
  }

  state.phase = "player";
}

// ---------------------------------------------------------------------------
// Acoes legais
// ---------------------------------------------------------------------------

export function getLegalActions(state: BlackjackState): BlackjackLegalActions {
  const none: BlackjackLegalActions = {
    canHit: false,
    canStand: false,
    canDouble: false,
    canSplit: false,
    canInsure: false,
  };
  if (state.phase !== "player") return none;

  if (state.insuranceOffered) {
    return { ...none, canInsure: true };
  }

  const hand = state.hands[state.activeHandIndex];
  if (!hand || hand.done) return none;

  const v = handValue(hand.cards);
  // Par para split: mesmo VALOR (10/J/Q/K contam todos como 10, como num casino).
  const tenValue = (c: Card) => (c.rank === 14 ? 11 : Math.min(c.rank, 10));
  const isPair =
    hand.cards.length === 2 && tenValue(hand.cards[0]) === tenValue(hand.cards[1]);

  return {
    canHit: !v.isBust && v.total < 21 && !hand.splitAces,
    canStand: true,
    canDouble: hand.cards.length === 2 && !hand.splitAces,
    canSplit: isPair && state.hands.length < 4,
    canInsure: false,
  };
}

// ---------------------------------------------------------------------------
// Aplicar acao do jogador
// ---------------------------------------------------------------------------

export function applyPlayerAction(
  state: BlackjackState,
  action: import("@/types/blackjack").BlackjackActionType,
  rng: Rng = Math.random,
): BlackjackState {
  if (state.phase !== "player") return state;
  const s = clone(state);

  // Seguro (antes de qualquer outra acao).
  if (s.insuranceOffered) {
    if (action === "insurance") {
      s.insuranceTaken = true;
      s.insuranceBet = Math.floor(s.baseBet / 2);
    } else if (action === "decline-insurance") {
      s.insuranceTaken = false;
    } else {
      return s; // so seguro/recusar sao validos agora
    }
    s.insuranceOffered = false;

    // "Peek": dealer verifica blackjack.
    if (handValue(s.dealer).isBlackjack) {
      dealerRevealAndSettle(s);
      return s;
    }
    if (handValue(s.hands[0].cards).isBlackjack) {
      dealerRevealAndSettle(s);
      return s;
    }
    s.phase = "player";
    return s;
  }

  const hand = s.hands[s.activeHandIndex];
  if (!hand || hand.done) return s;

  switch (action) {
    case "hit": {
      hand.cards.push(drawOne(s, rng));
      const v = handValue(hand.cards);
      if (v.isBust || v.total >= 21) {
        hand.done = true;
        advanceHand(s, rng);
      }
      break;
    }
    case "stand": {
      hand.done = true;
      advanceHand(s, rng);
      break;
    }
    case "double": {
      hand.bet *= 2;
      hand.isDoubled = true;
      hand.cards.push(drawOne(s, rng));
      hand.done = true;
      advanceHand(s, rng);
      break;
    }
    case "split": {
      splitHand(s, rng);
      break;
    }
    default:
      break;
  }

  return s;
}

function splitHand(state: BlackjackState, rng: Rng) {
  const idx = state.activeHandIndex;
  const hand = state.hands[idx];
  const [c1, c2] = hand.cards;
  const splitAces = c1.rank === 14;

  const handA = newHand([c1], hand.bet, true);
  const handB = newHand([c2], hand.bet, true);
  handA.splitAces = splitAces;
  handB.splitAces = splitAces;

  // Substitui a mao atual por A e insere B logo a seguir.
  state.hands.splice(idx, 1, handA, handB);

  // Distribui uma carta a primeira mao (A).
  handA.cards.push(drawOne(state, rng));
  if (splitAces) {
    // Ases divididos recebem so uma carta cada.
    handA.done = true;
    advanceHand(state, rng);
  } else {
    const v = handValue(handA.cards);
    if (v.total >= 21) {
      handA.done = true;
      advanceHand(state, rng);
    }
  }
}

/** Avanca para a proxima mao por jogar; se nao houver, joga o dealer. */
function advanceHand(state: BlackjackState, rng: Rng) {
  const next = state.hands.findIndex((h) => !h.done);
  if (next === -1) {
    dealerPlay(state, rng);
    return;
  }
  state.activeHandIndex = next;
  const h = state.hands[next];

  // Mao recem-dividida (so 1 carta) recebe a sua segunda carta.
  if (h.cards.length === 1) {
    h.cards.push(drawOne(state, rng));
    if (h.splitAces) {
      h.done = true;
      advanceHand(state, rng);
      return;
    }
    const v = handValue(h.cards);
    if (v.total >= 21) {
      h.done = true;
      advanceHand(state, rng);
    }
  }
}

// ---------------------------------------------------------------------------
// Jogo do dealer e liquidacao
// ---------------------------------------------------------------------------

function dealerPlay(state: BlackjackState, rng: Rng) {
  state.phase = "dealer";
  state.dealerHoleHidden = false;

  const anyLive = state.hands.some((h) => !handValue(h.cards).isBust);
  if (anyLive) {
    // Dealer pede enquanto < 17 (fica em soft 17 -> S17).
    let v = handValue(state.dealer);
    while (v.total < 17) {
      state.dealer.push(drawOne(state, rng));
      v = handValue(state.dealer);
    }
  }
  settle(state);
}

function dealerRevealAndSettle(state: BlackjackState) {
  state.phase = "dealer";
  state.dealerHoleHidden = false;
  settle(state);
}

function settle(state: BlackjackState) {
  const dv = handValue(state.dealer);
  const dealerBJ = dv.isBlackjack;
  let roundNet = 0;

  for (const h of state.hands) {
    const pv = handValue(h.cards);
    let net: number;
    let outcome: PlayerHand["outcome"];

    if (pv.isBust) {
      outcome = "bust";
      net = -h.bet;
    } else if (pv.isBlackjack && !h.fromSplit) {
      // Blackjack natural (nunca conta apos split).
      if (dealerBJ) {
        outcome = "push";
        net = 0;
      } else {
        outcome = "blackjack";
        net = Math.floor((h.bet * 3) / 2); // paga 3:2
      }
    } else if (dealerBJ) {
      outcome = "lose";
      net = -h.bet;
    } else if (dv.isBust || pv.total > dv.total) {
      outcome = "win";
      net = h.bet;
    } else if (pv.total < dv.total) {
      outcome = "lose";
      net = -h.bet;
    } else {
      outcome = "push";
      net = 0;
    }

    h.outcome = outcome;
    h.net = net;
    roundNet += net;
  }

  // Seguro: paga 2:1 se o dealer tiver blackjack, senao perde-se.
  if (state.insuranceTaken) {
    roundNet += dealerBJ ? state.insuranceBet * 2 : -state.insuranceBet;
  }

  state.roundNet = roundNet;
  state.roundResolved = true;
  state.phase = "done";
  state.message = buildMessage(state);

  // Marca necessidade de reembaralhar para a proxima ronda.
  if (state.shoe.length <= state.reshuffleAt) state.needsReshuffle = true;
}

function buildMessage(state: BlackjackState): string {
  if (state.hands.length === 1) {
    const h = state.hands[0];
    switch (h.outcome) {
      case "blackjack":
        return "Blackjack! Ganhou 3:2 🎉";
      case "win":
        return "Ganhou! 🎉";
      case "lose":
        return "Perdeu.";
      case "bust":
        return "Rebentou! Perdeu.";
      case "push":
        return "Empate (push).";
      default:
        return "";
    }
  }
  const wins = state.hands.filter((h) => h.outcome === "win" || h.outcome === "blackjack").length;
  const losses = state.hands.filter((h) => h.outcome === "lose" || h.outcome === "bust").length;
  const pushes = state.hands.filter((h) => h.outcome === "push").length;
  return `Resultado das maos — Ganhas: ${wins} · Perdidas: ${losses} · Empates: ${pushes}`;
}
