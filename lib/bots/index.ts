import type { Card } from "@/types/cards";
import type { BotLevel, LegalActions, PokerAction, PokerState } from "@/types/poker";
import type { Rng } from "@/lib/cards";
import { getLegalActions } from "@/lib/poker/engine";
import { estimateEquity } from "@/lib/poker/equity";
import { chenNorm, madeStrength } from "./strength";

export { chenScore, chenNorm, madeStrength } from "./strength";

interface BotContext {
  state: PokerState;
  legal: LegalActions;
  hole: Card[];
  /** Forca da mao 0..1 (chen pre-flop / equity ou categoria post-flop). */
  strength: number;
  toCall: number;
  pot: number;
  potOdds: number;
  preflop: boolean;
  /** Pre-flop ainda no nivel do big blind (ninguem subiu) -> situacao de abertura. */
  unraisedPreflop: boolean;
  bigBlind: number;
  opps: number;
  positionBonus: number;
  streetBet: number;
  rng: Rng;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/**
 * Decide a acao de um bot (offline) para o jogador a quem cabe agir.
 * O nivel "pro" usa esta logica (nivel Avancado) como fallback quando a IA
 * nao esta disponivel — a chamada a IA e feita na camada da UI/servidor.
 */
export function decideBotAction(state: PokerState, rng: Rng = Math.random): PokerAction {
  const p = state.players[state.toActIndex];
  if (!p) return { type: "check" };

  const legal = getLegalActions(state);
  const level: BotLevel = p.level === "pro" ? "advanced" : p.level;
  const preflop = state.community.length === 0;
  const toCall = legal.callAmount;
  const pot = state.pot;
  const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;
  const opps = state.players.filter(
    (x) => (x.status === "active" || x.status === "all-in") && x.id !== p.id,
  ).length;

  // Bonus de posicao: mais tarde (perto do botao) => ligeiramente mais agressivo.
  const n = state.players.length;
  const distFromButton = ((state.toActIndex - state.buttonIndex) + n) % n;
  const lateness = (distFromButton === 0 ? n : distFromButton) / n;
  const positionBonus = level === "beginner" ? 0 : (lateness - 0.5) * 0.08;

  // Forca da mao.
  let strength: number;
  if (preflop) {
    strength = chenNorm(p.holeCards);
  } else if (level === "beginner") {
    strength = madeStrength(p.holeCards, state.community);
  } else {
    const iters = level === "advanced" ? 280 : 130;
    strength = estimateEquity(
      p.holeCards,
      state.community,
      Math.max(1, opps),
      iters,
      rng,
    );
  }

  const ctx: BotContext = {
    state,
    legal,
    hole: p.holeCards,
    strength,
    toCall,
    pot,
    potOdds,
    preflop,
    unraisedPreflop: preflop && state.currentBet <= state.bigBlind,
    bigBlind: state.bigBlind,
    opps,
    positionBonus,
    streetBet: p.streetBet,
    rng,
  };

  switch (level) {
    case "beginner":
      return beginnerDecision(ctx);
    case "intermediate":
      return intermediateDecision(ctx);
    default:
      return advancedDecision(ctx);
  }
}

// ---------------------------------------------------------------------------
// Sizing helpers
// ---------------------------------------------------------------------------

function clampToRaise(ctx: BotContext, target: number): PokerAction {
  const { legal } = ctx;
  let amt = Math.round(target);

  if (legal.canBet) {
    amt = Math.max(amt, legal.minRaiseTo);
    amt = Math.min(amt, legal.maxRaiseTo);
    if (amt >= legal.maxRaiseTo) return { type: "all-in" };
    return { type: "bet", amount: amt };
  }
  if (legal.canRaise) {
    amt = Math.max(amt, legal.minRaiseTo);
    amt = Math.min(amt, legal.maxRaiseTo);
    if (amt >= legal.maxRaiseTo) return { type: "all-in" };
    return { type: "raise", amount: amt };
  }
  // Nao pode subir: iguala se preciso, senao passa.
  return legal.canCheck ? { type: "check" } : { type: "call" };
}

/** Aposta (street target) de fracao do pote. */
function betFraction(ctx: BotContext, frac: number): PokerAction {
  const size = Math.max(ctx.bigBlind, frac * ctx.pot);
  return clampToRaise(ctx, ctx.streetBet + size);
}

/** Subida: incremento de fracao de (pote + call) acima do currentBet. */
function raiseFraction(ctx: BotContext, frac: number): PokerAction {
  const extra = Math.max(ctx.state.minRaise, frac * (ctx.pot + ctx.toCall));
  return clampToRaise(ctx, ctx.state.currentBet + extra);
}

/** Abertura pre-flop padrao (~3x BB, mais se houver limpers). */
function preflopOpen(ctx: BotContext): PokerAction {
  const target = Math.max(ctx.bigBlind * 3, ctx.state.currentBet + ctx.state.minRaise);
  return clampToRaise(ctx, target);
}

/** Aposta se possivel, senao sobe (para a opcao do big blind / check-raise). */
function valueBetOrRaise(ctx: BotContext, frac: number): PokerAction {
  if (ctx.legal.canBet) return betFraction(ctx, frac);
  if (ctx.legal.canRaise) return raiseFraction(ctx, frac);
  return ctx.legal.canCheck ? { type: "check" } : { type: "call" };
}

// ---------------------------------------------------------------------------
// Niveis
// ---------------------------------------------------------------------------

/** Iniciante: regras simples, joga maos fortes, quase nunca faz bluff. */
function beginnerDecision(ctx: BotContext): PokerAction {
  const { legal, strength, toCall, preflop, unraisedPreflop, bigBlind } = ctx;

  if (toCall === 0) {
    if (strength > (preflop ? 0.6 : 0.62) && (legal.canBet || legal.canRaise)) {
      return valueBetOrRaise(ctx, 0.55);
    }
    return { type: "check" };
  }

  // Abertura pre-flop: abre com maos jogaveis, desiste de lixo (nada de limp com tudo).
  if (unraisedPreflop) {
    if (strength > 0.5) return preflopOpen(ctx);
    if (strength > 0.34) return { type: "call" };
    return { type: "fold" };
  }

  // Enfrenta uma subida (ou aposta pos-flop).
  if (strength > 0.8 && legal.canRaise) return raiseFraction(ctx, 0.75);
  if (strength > 0.5) return { type: "call" };
  const cheap = toCall <= bigBlind * 1.2;
  if (cheap && strength > 0.4) return { type: "call" };
  return { type: "fold" };
}

/** Intermedio: pot odds, posicao e bluff ocasional. */
function intermediateDecision(ctx: BotContext): PokerAction {
  const { legal, strength, potOdds, toCall, rng, positionBonus, unraisedPreflop } = ctx;
  const aggro = clamp01(strength + positionBonus);

  if (toCall === 0) {
    if (aggro > 0.6 && (legal.canBet || legal.canRaise)) return valueBetOrRaise(ctx, 0.6);
    if (legal.canBet && rng() < 0.12) return betFraction(ctx, 0.5); // bluff ocasional
    return { type: "check" };
  }

  if (unraisedPreflop) {
    if (aggro > 0.42) return preflopOpen(ctx);
    if (aggro > 0.3) return { type: "call" };
    if (positionBonus > 0.02 && rng() < 0.25) return preflopOpen(ctx); // roubo em posicao
    return { type: "fold" };
  }

  if (aggro > 0.78 && legal.canRaise) return raiseFraction(ctx, 0.8);
  if (strength >= potOdds + 0.03) return { type: "call" };
  if (legal.canRaise && rng() < 0.05 && strength > 0.4) return raiseFraction(ctx, 0.7);
  return { type: "fold" };
}

/** Avancado: equity vs pot odds, semi-bluff, agressividade variavel. */
function advancedDecision(ctx: BotContext): PokerAction {
  const { legal, strength, potOdds, toCall, rng, opps, positionBonus, unraisedPreflop } = ctx;
  const variance = (rng() - 0.5) * 0.06;
  const eq = clamp01(strength + positionBonus + variance);
  const bluffFreq = 0.18 / Math.max(1, opps); // menos bluff com mais adversarios

  if (toCall === 0) {
    if (eq > 0.58 && (legal.canBet || legal.canRaise))
      return valueBetOrRaise(ctx, eq > 0.8 ? 0.9 : 0.66);
    if (eq > 0.45 && legal.canBet && rng() < 0.5) return betFraction(ctx, 0.6);
    if (legal.canBet && rng() < bluffFreq) return betFraction(ctx, 0.6); // bluff
    return { type: "check" };
  }

  if (unraisedPreflop) {
    if (eq > 0.4) return preflopOpen(ctx);
    if (eq > 0.28) return { type: "call" };
    if (positionBonus > 0.02 && rng() < 0.3) return preflopOpen(ctx); // roubo em posicao
    return { type: "fold" };
  }

  if (eq > 0.7 && legal.canRaise) return raiseFraction(ctx, eq > 0.85 ? 1.0 : 0.75);
  if (eq >= potOdds + 0.01) {
    if (eq > 0.6 && legal.canRaise && rng() < 0.35) return raiseFraction(ctx, 0.7); // semi-bluff/value
    return { type: "call" };
  }
  // Equity abaixo das odds: maioritariamente fold, semi-bluff raro.
  if (legal.canRaise && eq > 0.33 && rng() < bluffFreq * 0.7) return raiseFraction(ctx, 0.7);
  return { type: "fold" };
}
