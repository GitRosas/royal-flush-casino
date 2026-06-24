"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AiDecisionInput, AiDecisionOutput, PokerAction, PokerState } from "@/types/poker";
import {
  applyAction,
  createPokerTable,
  getLegalActions,
  startHand,
} from "@/lib/poker/engine";
import { decideBotAction } from "@/lib/bots";
import { requestAiAction } from "@/lib/ai/client";
import { useCasinoStore, useHasHydrated } from "@/store/useCasinoStore";
import {
  POKER_BIG_BLIND,
  POKER_BOT_BUYIN,
  POKER_SMALL_BLIND,
} from "@/lib/constants";
import { sound } from "@/lib/sound";
import { formatChips } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { PokerTable } from "@/components/poker/PokerTable";
import { ActionControls } from "@/components/poker/ActionControls";
import { ActionLog } from "@/components/poker/ActionLog";
import { HandRankings } from "@/components/poker/HandRankings";

export default function PokerPage() {
  const hydrated = useHasHydrated();
  const numBots = useCasinoStore((s) => s.settings.pokerBots);
  const botLevel = useCasinoStore((s) => s.settings.botLevel);
  const aiEnabled = useCasinoStore((s) => s.settings.aiEnabled);

  if (!hydrated) {
    return <div className="py-20 text-center text-text-muted">A preparar a mesa…</div>;
  }

  // A chave reinicia a mesa quando o setup muda (nº de bots / nível / IA).
  return <PokerGame key={`${numBots}-${botLevel}-${aiEnabled}`} />;
}

function playActionSound(action: PokerAction) {
  if (action.type === "fold") sound.play("click");
  else if (action.type === "check") sound.play("check");
  else sound.play("chip");
}

function PokerGame() {
  const numBots = useCasinoStore((s) => s.settings.pokerBots);
  const botLevel = useCasinoStore((s) => s.settings.botLevel);
  const aiEnabled = useCasinoStore((s) => s.settings.aiEnabled);
  const reduceMotion = useCasinoStore((s) => s.settings.reduceMotion);
  const setChips = useCasinoStore((s) => s.setChips);
  const rebuy = useCasinoStore((s) => s.rebuy);
  const recordPoker = useCasinoStore((s) => s.recordPoker);

  const makeTable = useCallback(
    (chips: number) =>
      createPokerTable({
        humanName: "Você",
        humanChips: chips,
        numBots,
        botLevel,
        smallBlind: POKER_SMALL_BLIND,
        bigBlind: POKER_BIG_BLIND,
        botBuyIn: POKER_BOT_BUYIN,
      }),
    [numBots, botLevel],
  );

  const [state, setState] = useState<PokerState>(() =>
    makeTable(useCasinoStore.getState().chips),
  );
  const [thinkingId, setThinkingId] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const settledHandRef = useRef(-1);
  const startedRef = useRef(false);
  const prevCommunityLen = useRef(0);

  const human = state.players.find((p) => p.isHuman)!;
  const humanToAct =
    state.phase === "betting" && state.players[state.toActIndex]?.isHuman;
  const legal = humanToAct ? getLegalActions(state) : null;
  const reveal =
    state.phase === "handComplete" && !!state.result && !state.result.wonByFold;
  const winnerIds = useMemo(
    () => new Set(state.result?.shares.flatMap((s) => s.winnerIds) ?? []),
    [state.result],
  );

  const deal = useCallback(() => {
    const next = startHand(stateRef.current);
    stateRef.current = next;
    sound.play("shuffle");
    setState(next);
  }, []);

  // Primeira mão (uma vez).
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (stateRef.current.players.find((p) => p.isHuman)!.stack > 0) {
      deal();
    }
  }, [deal]);

  // Som de distribuição quando saem novas cartas comunitárias.
  useEffect(() => {
    const len = state.community.length;
    if (len > prevCommunityLen.current && len > 0) sound.play("deal");
    prevCommunityLen.current = len;
  }, [state.community.length]);

  // Loop dos bots / IA.
  useEffect(() => {
    if (state.phase !== "betting") return;
    const cur = state.players[state.toActIndex];
    if (!cur || cur.isHuman) return;

    let cancelled = false;
    // Bots pensam um pouco mais para a jogada ser percetível.
    const delay = reduceMotion ? 350 : 1000 + Math.floor(Math.random() * 900);

    const timer = setTimeout(async () => {
      const s = stateRef.current;
      if (cancelled || s.phase !== "betting") return;
      const actor = s.players[s.toActIndex];
      if (!actor || actor.isHuman) return;

      let action: PokerAction | null = null;

      if (actor.level === "pro" && aiEnabled) {
        setThinkingId(actor.id);
        const ai = await requestAiAction(buildAiInput(s));
        if (cancelled) return;
        if (ai) action = coerceAiAction(ai, s);
        setThinkingId(null);
      }
      if (cancelled) return;
      if (!action) action = decideBotAction(s);

      playActionSound(action);
      const next = applyAction(stateRef.current, action);
      stateRef.current = next;
      setState(next);
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state, aiEnabled, reduceMotion]);

  // Liquidação: sincroniza fichas e estatísticas (uma vez por mão).
  useEffect(() => {
    if (state.phase !== "handComplete") return;
    if (settledHandRef.current === state.handNumber) return;
    settledHandRef.current = state.handNumber;

    const h = state.players.find((p) => p.isHuman)!;
    setChips(h.stack);

    const net = state.result?.netByPlayer["human"] ?? 0;
    const potWon = state.result
      ? Math.max(
          0,
          ...state.result.shares
            .filter((sh) => sh.winnerIds.includes("human"))
            .map((sh) => sh.amount),
        )
      : 0;
    recordPoker({ won: net > 0, potWon });

    if (net > 0) sound.play("win");
    else if (net < 0) sound.play("lose");
  }, [state.phase, state.handNumber, state.players, state.result, setChips, recordPoker]);

  const onHumanAction = useCallback(
    (action: PokerAction) => {
      const s = stateRef.current;
      if (s.phase !== "betting" || !s.players[s.toActIndex]?.isHuman) return;
      playActionSound(action);
      const next = applyAction(s, action);
      stateRef.current = next; // evita dupla aplicação em cliques rápidos
      // Mantém o saldo persistido a refletir as fichas já comprometidas.
      setChips(next.players.find((p) => p.isHuman)!.stack);
      setState(next);
    },
    [setChips],
  );

  const onRebuy = useCallback(() => {
    rebuy();
    sound.play("chip");
    const fresh = makeTable(useCasinoStore.getState().chips);
    const next = startHand(fresh);
    stateRef.current = next;
    setState(next);
  }, [rebuy, makeTable]);

  const handOver = state.phase === "handComplete";
  const humanBusted = human.stack <= 0 && handOver;

  return (
    <div className="flex flex-col gap-4 pt-2">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl text-gradient-gold sm:text-3xl">
            Poker · Texas Hold&apos;em
          </h1>
          <p className="text-xs text-text-muted">
            Blinds {POKER_SMALL_BLIND}/{POKER_BIG_BLIND} · Nível {labelLevel(botLevel)}
            {botLevel === "pro" && (aiEnabled ? " · IA ligada" : " · IA desligada (fallback)")}
            {" · "}Mão #{state.handNumber}
          </p>
        </div>
        {thinkingId && (
          <span className="animate-fade-in rounded-full bg-primary/15 px-3 py-1 text-xs text-primary ring-1 ring-primary/30">
            🤖 Adversário a pensar (IA)…
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)_14rem] lg:items-start xl:gap-8">
        {/* Esquerda: ranking das mãos */}
        <div className="order-2 lg:order-1">
          <HandRankings />
        </div>

        {/* Centro: mesa + controlos (em destaque) */}
        <div className="order-1 flex flex-col gap-2 lg:order-2">
          <PokerTable state={state} reveal={reveal} winnerIds={winnerIds} />

          {/* Painel de ação / resultado — junto à mesa */}
          <div className="min-h-[7rem] -mt-2">
            {humanToAct && legal ? (
              <ActionControls state={state} legal={legal} onAction={onHumanAction} />
            ) : handOver ? (
              <ResultPanel
                state={state}
                humanBusted={humanBusted}
                onNext={deal}
                onRebuy={onRebuy}
              />
            ) : (
              <div className="grid h-28 place-items-center rounded-2xl border border-border bg-surface/40 text-text-muted">
                {state.phase === "betting"
                  ? "A aguardar os adversários…"
                  : "—"}
              </div>
            )}
          </div>
        </div>

        {/* Direita: histórico da mão */}
        <div className="order-3">
          <ActionLog entries={state.actionLog} />
        </div>
      </div>
    </div>
  );
}

function ResultPanel({
  state,
  humanBusted,
  onNext,
  onRebuy,
}: {
  state: PokerState;
  humanBusted: boolean;
  onNext: () => void;
  onRebuy: () => void;
}) {
  const net = state.result?.netByPlayer["human"] ?? 0;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-primary/30 bg-surface/70 p-4 text-center">
      <div className="space-y-1">
        {state.result?.shares.map((sh, i) => (
          <div key={i} className="text-sm">
            <span className="font-semibold text-primary">{sh.winnerNames.join(", ")}</span>{" "}
            ganha <span className="tabular-nums">{formatChips(sh.amount)}</span>
            {sh.handLabel ? ` · ${sh.handLabel}` : ""}
          </div>
        ))}
        <div className={net >= 0 ? "text-win" : "text-lose"}>
          {net > 0 ? `+${formatChips(net)}` : net < 0 ? formatChips(net) : "±0"} fichas
        </div>
      </div>
      {humanBusted ? (
        <Button variant="gold" onClick={onRebuy}>
          Recarregar fichas e continuar
        </Button>
      ) : (
        <Button variant="gold" onClick={onNext}>
          Nova mão →
        </Button>
      )}
    </div>
  );
}

function labelLevel(level: string): string {
  return (
    { beginner: "Iniciante", intermediate: "Intermédio", advanced: "Avançado", pro: "Profissional" }[
      level
    ] ?? level
  );
}

// ---- Helpers de IA -------------------------------------------------------

function buildAiInput(state: PokerState): AiDecisionInput {
  const p = state.players[state.toActIndex];
  const legal = getLegalActions(state);
  const n = state.players.length;
  const dist = ((state.toActIndex - state.buttonIndex) + n) % n;
  const position =
    dist === 0 ? "Botão (dealer)" : dist === 1 ? "Small blind" : dist === 2 ? "Big blind" : `${dist} a seguir ao botão`;
  const numActive = state.players.filter(
    (x) => x.status === "active" || x.status === "all-in",
  ).length;
  const betHistory = state.actionLog
    .slice(-12)
    .map((e) => (e.playerId === "system" ? e.text : `${e.playerName} ${e.text}`));

  return {
    holeCards: p.holeCards,
    community: state.community,
    pot: state.pot,
    toCall: legal.callAmount,
    minRaiseTo: legal.minRaiseTo,
    maxRaiseTo: legal.maxRaiseTo,
    bigBlind: state.bigBlind,
    street: state.street,
    myStack: p.stack,
    position,
    numActivePlayers: numActive,
    betHistory,
  };
}

/** Converte a sugestão da IA numa jogada garantidamente legal. */
function coerceAiAction(ai: AiDecisionOutput, state: PokerState): PokerAction {
  const legal = getLegalActions(state);
  const fallbackPassive = (): PokerAction =>
    legal.canCheck ? { type: "check" } : legal.canCall ? { type: "call" } : { type: "fold" };

  switch (ai.action) {
    case "fold":
      return { type: "fold" };
    case "check":
      return legal.canCheck ? { type: "check" } : fallbackPassive();
    case "call":
      return legal.canCall ? { type: "call" } : fallbackPassive();
    case "all-in":
      return legal.canBet || legal.canRaise ? { type: "all-in" } : fallbackPassive();
    case "bet":
    case "raise": {
      if (!(legal.canBet || legal.canRaise)) return fallbackPassive();
      let amt = ai.amount ?? legal.minRaiseTo;
      amt = Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, Math.round(amt)));
      if (amt >= legal.maxRaiseTo) return { type: "all-in" };
      return { type: legal.canBet ? "bet" : "raise", amount: amt };
    }
    default:
      return fallbackPassive();
  }
}
