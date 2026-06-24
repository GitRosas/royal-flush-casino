import type { Card } from "./cards";

export type BlackjackPhase =
  | "betting"
  | "player"
  | "dealer"
  | "settle"
  | "done";

export type HandOutcome =
  | "win"
  | "lose"
  | "push"
  | "blackjack"
  | "bust"
  | "surrender"
  | "pending";

export type BlackjackActionType =
  | "hit"
  | "stand"
  | "double"
  | "split"
  | "insurance"
  | "decline-insurance";

export interface PlayerHand {
  cards: Card[];
  bet: number;
  /** Verdadeiro depois de Stand/Bust/Blackjack — nao recebe mais cartas. */
  done: boolean;
  isDoubled: boolean;
  /** Resultou de um split. */
  fromSplit: boolean;
  /** Split de Ases (recebe so 1 carta por mao). */
  splitAces: boolean;
  outcome: HandOutcome;
  /** Ganho liquido apos liquidacao (negativo = perda). */
  net: number;
}

export interface BlackjackState {
  /** Cartas por distribuir (topo no fim do array). */
  shoe: Card[];
  numDecks: number;
  /** Quando o shoe atinge este tamanho, reembaralha na proxima mao. */
  reshuffleAt: number;
  needsReshuffle: boolean;
  phase: BlackjackPhase;
  /** Aposta base escolhida na fase de aposta. */
  baseBet: number;
  hands: PlayerHand[];
  activeHandIndex: number;
  dealer: Card[];
  /** A segunda carta do dealer esta tapada? */
  dealerHoleHidden: boolean;
  insuranceOffered: boolean;
  insuranceTaken: boolean;
  insuranceBet: number;
  /** Mensagem de resultado para a UI. */
  message: string;
  /** Ganho liquido total da ronda (todas as maos + seguro). */
  roundNet: number;
  roundResolved: boolean;
}

export interface BlackjackHandValue {
  total: number;
  /** Verdadeiro se conta um As como 11 (soft). */
  soft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
}

export interface BlackjackLegalActions {
  canHit: boolean;
  canStand: boolean;
  canDouble: boolean;
  canSplit: boolean;
  canInsure: boolean;
}
