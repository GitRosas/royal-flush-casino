"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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

// Mantém a sessão de Poker viva ao navegar entre páginas (não reinicia o jogo).
// Em memória: sobrevive à navegação na app; reinicia só num recarregamento total.
const pokerHolder: { table: PokerState | null; configKey: string; settledHand: number } = {
  table: null,
  configKey: "",
  settledHand: -1,
};

function PokerGame() {
  const numBots = useCasinoStore((s) => s.settings.pokerBots);
  const botLevel = useCasinoStore((s) => s.settings.botLevel);
  const aiEnabled = useCasinoStore((s) => s.settings.aiEnabled);
  const reduceMotion = useCasinoStore((s) => s.settings.reduceMotion);
  const setChips = useCasinoStore((s) => s.setChips);
  const rebuy = useCasinoStore((s) => s.rebuy);
  const recordPoker = useCasinoStore((s) => s.recordPoker);
  const setActiveGame = useCasinoStore((s) => s.setActiveGame);
  const activeGame = useCasinoStore((s) => s.activeGame);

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

  const configKey = `${numBots}|${botLevel}|${aiEnabled}`;

  const [state, setState] = useState<PokerState>(() => {
    // Só reutiliza a sessão preservada se houver uma MÃO em curso (não idle) e a
    // configuração não mudou. Uma mesa "idle" tem de refletir SEMPRE a carteira
    // atual — caso contrário um stack velho podia repor fichas gastas no Blackjack.
    if (
      pokerHolder.table &&
      pokerHolder.table.phase !== "idle" &&
      pokerHolder.configKey === configKey
    ) {
      return pokerHolder.table;
    }
    const t = makeTable(useCasinoStore.getState().chips);
    pokerHolder.table = t;
    pokerHolder.configKey = configKey;
    pokerHolder.settledHand = -1;
    return t;
  });
  const [thinkingId, setThinkingId] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const settledHandRef = useRef(pokerHolder.settledHand);
  const prevCommunityLen = useRef(state.community.length);

  // Preserva a sessão em memória ao desmontar/navegar.
  useEffect(() => {
    pokerHolder.table = state;
    pokerHolder.configKey = configKey;
  }, [state, configKey]);

  const human = state.players.find((p) => p.isHuman)!;

  // A carteira partilhada reflete o stack disponível do humano (já sem as fichas
  // no pote) — MAS só quando o Poker é o dono da carteira (cadeado === "poker").
  // Sem esta guarda, uma montagem da página podia reescrever a carteira com um
  // stack velho e desfazer apostas/ganhos feitos no Blackjack (fabricar fichas).
  useEffect(() => {
    if (useCasinoStore.getState().activeGame === "poker") setChips(human.stack);
  }, [human.stack, setChips]);

  // Se retomamos uma sessão já sentada (ex.: voltar do Blackjack), reafirma o
  // cadeado para o Poker — só um jogo pode ocupar a carteira de cada vez.
  useEffect(() => {
    if (
      stateRef.current.phase !== "idle" &&
      useCasinoStore.getState().activeGame !== "blackjack"
    ) {
      setActiveGame("poker");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    pokerHolder.settledHand = state.handNumber; // não re-liquidar ao voltar à página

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

  // Botão "Jogar" inicial: só começa quando o utilizador clicar (não obriga
  // ninguém a apostar só por entrar na página). Ocupa a sala (cadeado).
  const onStartGame = useCallback(() => {
    setActiveGame("poker");
    const h = stateRef.current.players.find((p) => p.isHuman);
    if (h && h.stack > 0) deal();
    else onRebuy();
  }, [deal, onRebuy, setActiveGame]);

  // "Sair da sala": liberta a carteira para o outro jogo e volta ao ecrã JOGAR.
  // Se sair a meio de uma mão, perde o que já está no pote (já descontado do
  // saldo) — tal como abandonar uma mão num casino.
  const onLeaveRoom = useCallback(() => {
    sound.play("click");
    const stack = stateRef.current.players.find((p) => p.isHuman)!.stack;
    setChips(stack); // garante o saldo exato antes de reiniciar a mesa
    const fresh = makeTable(stack);
    stateRef.current = fresh;
    pokerHolder.table = fresh;
    pokerHolder.configKey = configKey;
    pokerHolder.settledHand = -1;
    settledHandRef.current = -1;
    prevCommunityLen.current = fresh.community.length;
    setState(fresh);
    setActiveGame(null);
  }, [makeTable, setChips, setActiveGame, configKey]);

  const handOver = state.phase === "handComplete";
  const humanBusted = human.stack <= 0 && handOver;

  // Segurança: enquanto houver uma ronda de Blackjack a decorrer, não dá para
  // entrar na sala de Poker (não se pode clicar em JOGAR). A carteira é a mesma.
  if (activeGame === "blackjack") {
    return (
      <div className="grid place-items-center py-16 sm:py-24">
        <div className="animate-pop-in flex max-w-sm flex-col items-center gap-4 rounded-3xl border border-primary/30 bg-surface/70 p-8 text-center shadow-card">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-3xl text-primary ring-1 ring-primary/30">
            🔒
          </span>
          <h1 className="font-display text-2xl text-gradient-gold">Tens uma mão de Blackjack a decorrer</h1>
          <p className="text-sm text-text-muted">
            As fichas são as mesmas nos dois jogos. Termina a ronda de Blackjack antes
            de entrar na sala de Poker — assim nunca apostas mais do que tens.
          </p>
          <Link
            href="/blackjack"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-primary-soft to-primary px-6 font-bold text-black shadow-glow transition-transform hover:scale-[1.03]"
          >
            ♣ Voltar ao Blackjack
          </Link>
        </div>
      </div>
    );
  }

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
        <div className="flex items-center gap-2">
          {thinkingId && (
            <span className="animate-fade-in rounded-full bg-primary/15 px-3 py-1 text-xs text-primary ring-1 ring-primary/30">
              🤖 Adversário a pensar (IA)…
            </span>
          )}
          {state.phase !== "idle" && (
            <button
              onClick={onLeaveRoom}
              title="Sair da sala e libertar as fichas para o Blackjack"
              className="inline-flex items-center gap-1.5 rounded-xl border border-lose/60 bg-lose/15 px-4 py-2 text-sm font-bold text-lose ring-1 ring-lose/30 transition-all hover:bg-lose/25 hover:ring-lose/60 active:scale-95"
            >
              <span aria-hidden>↩</span> Sair da sala
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)_14rem] lg:items-start xl:gap-8">
        {/* Esquerda: ranking das mãos */}
        <div className="order-2 lg:order-1">
          <HandRankings />
        </div>

        {/* Centro: mesa + controlos (em destaque) */}
        <div className="order-1 flex flex-col gap-2 lg:order-2">
          <PokerTable
            state={state}
            reveal={reveal}
            winnerIds={winnerIds}
            onStart={onStartGame}
          />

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
            ) : state.phase === "idle" ? null : (
              <div className="grid h-28 place-items-center rounded-2xl border border-border bg-surface/40 text-text-muted">
                {state.phase === "betting" ? "A aguardar os adversários…" : "—"}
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
