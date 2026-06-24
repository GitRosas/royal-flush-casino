import type { Card } from "./cards";

export type BotLevel = "beginner" | "intermediate" | "advanced" | "pro";

/** Fase da mao (ronda de aposta). */
export type Street = "preflop" | "flop" | "turn" | "river" | "showdown";

/** Fase global da maquina de estados da mao. */
export type PokerPhase =
  | "idle"
  | "betting"
  | "showdown"
  | "payout"
  | "handComplete";

export type PlayerStatus = "active" | "folded" | "all-in" | "busted";

export type PokerActionType =
  | "fold"
  | "check"
  | "call"
  | "bet"
  | "raise"
  | "all-in";

export interface PokerPlayer {
  id: string;
  name: string;
  isHuman: boolean;
  /** Emoji/inicial usado no avatar. */
  avatar: string;
  /** Nivel de dificuldade (ignorado para o humano). */
  level: BotLevel;
  /** Fichas disponiveis. */
  stack: number;
  /** Cartas tapadas (2 quando em jogo). */
  holeCards: Card[];
  /** Fichas comprometidas na ronda de aposta atual. */
  streetBet: number;
  /** Fichas comprometidas no total da mao (para side pots). */
  totalBet: number;
  status: PlayerStatus;
  /** Ja agiu desde a ultima aposta/subida nesta ronda. */
  hasActed: boolean;
  lastAction?: PokerActionType;
  /** Resultado avaliado no showdown (preenchido no fim). */
  showdownLabel?: string;
}

/** Pote principal ou side pot. */
export interface Pot {
  amount: number;
  /** Ids elegiveis a ganhar este pote. */
  eligiblePlayerIds: string[];
  /** Etiqueta (Pote principal / Side pot 1...). */
  label: string;
}

export interface ActionLogEntry {
  id: number;
  playerId: string;
  playerName: string;
  text: string;
  street: Street;
}

export interface PotResultShare {
  potLabel: string;
  amount: number;
  winnerIds: string[];
  winnerNames: string[];
  handLabel: string;
}

export interface HandResult {
  /** Distribuicao por pote. */
  shares: PotResultShare[];
  /** Ganho liquido por jogador (delta no stack desta mao). */
  netByPlayer: Record<string, number>;
  /** Maos reveladas no showdown (id -> etiqueta). */
  revealed: Record<string, string>;
  /** Verdadeiro se a mao terminou por toda a gente exceto um ter foldado. */
  wonByFold: boolean;
}

export interface PokerConfig {
  smallBlind: number;
  bigBlind: number;
  /** Nivel base dos bots (o nivel "pro" usa IA quando ativa). */
  botLevel: BotLevel;
}

/** Estado completo da mesa de poker (gerido por reducer puro). */
export interface PokerState {
  players: PokerPlayer[];
  buttonIndex: number;
  smallBlind: number;
  bigBlind: number;
  community: Card[];
  /** Baralho restante (topo no fim do array). */
  deck: Card[];
  street: Street;
  phase: PokerPhase;
  /** Total de fichas em todos os potes (para mostrar). */
  pot: number;
  /** Potes calculados (principal + side pots). */
  pots: Pot[];
  /** Valor a igualar na ronda atual. */
  currentBet: number;
  /** Incremento minimo de subida valido. */
  minRaise: number;
  /**
   * A ronda esta "reaberta" para subir? Fica false apos um all-in curto
   * (incremento < minRaise): quem ja agiu so pode pagar/desistir; quem ainda
   * nao agiu mantem todas as opcoes. (Regra NLHE de reabertura.)
   */
  reopened: boolean;
  /** Indice do jogador a quem cabe agir (-1 = ninguem). */
  toActIndex: number;
  /** Ultimo a apostar/subir nesta ronda. */
  lastAggressorIndex: number | null;
  actionLog: ActionLogEntry[];
  handNumber: number;
  botLevel: BotLevel;
  /** Buy-in usado para recompra automatica dos bots sem fichas. */
  botBuyIn: number;
  result?: HandResult;
  /** Contador interno para ids de log. */
  logSeq: number;
}

/** Acoes legais para o jogador a quem cabe agir. */
export interface LegalActions {
  canFold: boolean;
  canCheck: boolean;
  canCall: boolean;
  /** Valor necessario para igualar (call). */
  callAmount: number;
  canBet: boolean;
  canRaise: boolean;
  /** Total minimo a que se pode subir/apostar (valor final, nao incremento). */
  minRaiseTo: number;
  /** Total maximo (all-in). */
  maxRaiseTo: number;
}

/** Acao emitida por humano ou bot. */
export interface PokerAction {
  type: PokerActionType;
  /** Para bet/raise: total a que sobe (street bet final). */
  amount?: number;
}

/** Informacao enviada para a IA (server-side). Sem segredos de outros jogadores. */
export interface AiDecisionInput {
  holeCards: Card[];
  community: Card[];
  pot: number;
  toCall: number;
  minRaiseTo: number;
  maxRaiseTo: number;
  bigBlind: number;
  street: Street;
  myStack: number;
  position: string;
  numActivePlayers: number;
  betHistory: string[];
}

export interface AiDecisionOutput {
  action: PokerActionType;
  amount?: number;
  reasoning?: string;
  /** Origem da decisao (para debug/UI). */
  source?: "ai" | "fallback";
}
