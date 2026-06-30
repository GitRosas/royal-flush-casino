"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { BlackjackActionType, BlackjackState } from "@/types/blackjack";
import {
  applyPlayerAction,
  createBlackjackState,
  getLegalActions,
  handValue,
  startRound,
  totalWagered,
} from "@/lib/blackjack";
import { useCasinoStore, useHasHydrated } from "@/store/useCasinoStore";
import { BLACKJACK_CHIP_VALUES, BLACKJACK_DECKS, LOW_CHIPS_THRESHOLD } from "@/lib/constants";
import { formatChips } from "@/lib/cn";
import { sound } from "@/lib/sound";
import { BlackjackTable } from "@/components/blackjack/BlackjackTable";
import { BlackjackRules } from "@/components/blackjack/BlackjackRules";
import { ResultsHistory, type RoundResult } from "@/components/blackjack/ResultsHistory";

const MIN_CHIP = BLACKJACK_CHIP_VALUES[0]; // ficha mais baixa (pre-inserida)

/** Total de cartas em jogo (banca + todas as mãos). */
function cardCount(s: BlackjackState): number {
  return s.dealer.length + s.hands.reduce((a, h) => a + h.cards.length, 0);
}

export default function BlackjackPage() {
  const hydrated = useHasHydrated();
  const chips = useCasinoStore((s) => s.chips);
  const addChips = useCasinoStore((s) => s.addChips);
  const rebuy = useCasinoStore((s) => s.rebuy);
  const recordBlackjack = useCasinoStore((s) => s.recordBlackjack);
  const reduceMotion = useCasinoStore((s) => s.settings.reduceMotion);
  const activeGame = useCasinoStore((s) => s.activeGame);
  const setActiveGame = useCasinoStore((s) => s.setActiveGame);

  const [state, setState] = useState<BlackjackState>(() => createBlackjackState(BLACKJACK_DECKS));
  const [bet, setBet] = useState<number>(0); // mesa vazia; o utilizador toca para apostar
  const [selectedChip, setSelectedChip] = useState<number>(MIN_CHIP); // ficha mais baixa pré-selecionada
  const [showResult, setShowResult] = useState(false);
  const [dealerVisible, setDealerVisible] = useState(0);
  const [history, setHistory] = useState<RoundResult[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const creditedRef = useRef(true);
  const statsRef = useRef(true);

  // Timers dos "barulhinhos" de carta — rastreados para limpeza.
  const tickTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearTicks = useCallback(() => {
    tickTimers.current.forEach(clearTimeout);
    tickTimers.current = [];
  }, []);
  const playCardTicks = useCallback((count: number) => {
    for (let i = 0; i < count; i++) {
      tickTimers.current.push(setTimeout(() => sound.play("deal"), i * 130));
    }
  }, []);
  useEffect(() => () => clearTicks(), [clearTicks]);

  // Cadeado partilhado: enquanto houver uma ronda a decorrer (fase != "betting"),
  // o Blackjack ocupa a carteira e o Poker fica bloqueado — só um jogo de cada
  // vez. Não toca no cadeado se o Poker for o dono (página já bloqueada).
  useEffect(() => {
    if (useCasinoStore.getState().activeGame === "poker") return;
    setActiveGame(state.phase === "betting" ? null : "blackjack");
  }, [state.phase, setActiveGame]);

  // Estatísticas (uma vez por ronda) — invisíveis, podem ser imediatas.
  useEffect(() => {
    if (state.phase !== "done" || statsRef.current) return;
    statsRef.current = true;
    recordBlackjack({
      handsPlayed: state.hands.length,
      handsWon: state.hands.filter((h) => h.outcome === "win" || h.outcome === "blackjack").length,
      pushes: state.hands.filter((h) => h.outcome === "push").length,
      blackjacks: state.hands.filter((h) => h.outcome === "blackjack").length,
    });
  }, [state, recordBlackjack]);

  // Revelação: a banca mostra as cartas uma a uma (a partir da 3.ª) com o total
  // a somar; só no FIM se credita o saldo, regista o resultado, mostra a
  // mensagem e toca o som — para não revelar o desfecho antes das cartas.
  useEffect(() => {
    if (state.phase !== "done") {
      setShowResult(false);
      return;
    }
    const total = state.dealer.length;
    const step = reduceMotion ? 150 : 480;
    const net = state.roundNet;
    const dv = handValue(state.dealer);
    const settled = state; // captura o estado desta ronda
    setShowResult(false);
    setDealerVisible(2); // as 2 iniciais (carta tapada agora revelada)

    // Credita o retorno e regista o resultado (exatamente uma vez).
    const credit = () => {
      if (creditedRef.current) return;
      creditedRef.current = true;
      addChips(totalWagered(settled) + net);
      setHistory((h) =>
        [
          {
            dealerTotal: dv.total,
            dealerBust: dv.isBust,
            outcome: net > 0 ? "win" : net < 0 ? "lose" : "push",
          } as RoundResult,
          ...h,
        ].slice(0, 24),
      );
    };

    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let k = 3; k <= total; k++) {
      timers.push(
        setTimeout(() => {
          setDealerVisible(k);
          sound.play("deal");
        }, (k - 2) * step),
      );
    }
    const resultDelay =
      (reduceMotion ? 120 : 350) + Math.max(0, total - 2) * step + (reduceMotion ? 80 : 350);
    timers.push(
      setTimeout(() => {
        credit();
        setShowResult(true);
        if (net > 0) sound.play("win");
        else if (net < 0) sound.play("lose");
      }, resultDelay),
    );

    return () => {
      timers.forEach(clearTimeout);
      credit(); // se sair antes de revelar, credita na mesma (nunca perde fichas)
    };
  }, [state.phase, state.dealer.length, state.roundNet, reduceMotion, addChips]);

  const newRound = useCallback(() => {
    // Mantém na mesa exatamente o valor apostado na ronda anterior (limitado às
    // fichas disponíveis, para nunca ficar uma aposta maior do que existe).
    setBet((b) => Math.min(b, useCasinoStore.getState().chips));
    setState((s) => ({
      ...s,
      phase: "betting",
      hands: [],
      dealer: [],
      dealerHoleHidden: true,
      message: "",
      roundNet: 0,
      roundResolved: false,
      insuranceOffered: false,
      insuranceTaken: false,
      insuranceBet: 0,
    }));
  }, []);

  // Após mostrar o resultado, volta automaticamente ao tabuleiro (sem "Nova mão").
  useEffect(() => {
    if (state.phase !== "done" || !showResult) return;
    const t = setTimeout(newRound, reduceMotion ? 900 : 2400);
    return () => clearTimeout(t);
  }, [state.phase, showResult, reduceMotion, newRound]);

  const addSelectedChip = useCallback(() => {
    setBet((b) => (b + selectedChip <= chips ? b + selectedChip : b));
    sound.play("chip");
  }, [selectedChip, chips]);

  // Botão ×2: duplica o que está na mesa (limitado às fichas disponíveis).
  const doubleBet = useCallback(() => {
    setBet((b) => Math.min(b * 2, chips));
    sound.play("chip");
  }, [chips]);

  const deal = useCallback(() => {
    const prev = stateRef.current;
    if (prev.phase !== "betting") return;
    const b = bet;
    if (b <= 0 || b > chips) return;
    const next = startRound(prev, b);
    stateRef.current = next;
    clearTicks();
    addChips(-(totalWagered(next) - totalWagered(prev)));
    creditedRef.current = false;
    statsRef.current = false;
    setDealerVisible(2); // arranca sempre em 2 (evita flash na transição p/ "done")
    if (prev.needsReshuffle) sound.play("shuffle");
    playCardTicks(cardCount(next) - cardCount(prev));
    setState(next);
  }, [bet, chips, addChips, clearTicks, playCardTicks]);

  const act = useCallback(
    (action: BlackjackActionType) => {
      const prev = stateRef.current;
      if (prev.phase !== "player") return;
      const next = applyPlayerAction(prev, action);
      stateRef.current = next;
      clearTicks();
      const delta = totalWagered(next) - totalWagered(prev);
      if (delta > 0) addChips(-delta);

      // Som: viragem da carta tapada + barulhinho só das cartas do JOGADOR.
      // (As cartas que a banca saca tocam na revelação progressiva.)
      if (prev.dealerHoleHidden && !next.dealerHoleHidden) sound.play("flip");
      const prevPlayer = prev.hands.reduce((a, h) => a + h.cards.length, 0);
      const nextPlayer = next.hands.reduce((a, h) => a + h.cards.length, 0);
      if (nextPlayer > prevPlayer) playCardTicks(nextPlayer - prevPlayer);

      setState(next);
    },
    [addChips, clearTicks, playCardTicks],
  );

  const onRebuy = useCallback(() => {
    rebuy();
    sound.play("chip");
  }, [rebuy]);

  if (!hydrated) {
    return <div className="py-20 text-center text-text-muted">A preparar a mesa…</div>;
  }

  // Segurança: a carteira é a MESMA nos dois jogos. Enquanto estiveres numa sala
  // de Poker, o Blackjack fica bloqueado — assim nunca é possível apostar as
  // mesmas fichas em dois sítios ao mesmo tempo.
  if (activeGame === "poker") {
    return (
      <div className="grid place-items-center py-16 sm:py-24">
        <div className="animate-pop-in flex max-w-sm flex-col items-center gap-4 rounded-3xl border border-primary/30 bg-surface/70 p-8 text-center shadow-card">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-3xl text-primary ring-1 ring-primary/30">
            🔒
          </span>
          <h1 className="font-display text-2xl text-gradient-gold">Estás numa sala de Poker</h1>
          <p className="text-sm text-text-muted">
            As fichas são as mesmas nos dois jogos. Para jogar Blackjack, sai primeiro
            da sala de Poker — assim nunca apostas mais do que tens.
          </p>
          <Link
            href="/poker"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-primary-soft to-primary px-6 font-bold text-black shadow-glow transition-transform hover:scale-[1.03]"
          >
            ♠ Voltar ao Poker
          </Link>
        </div>
      </div>
    );
  }

  const legal = state.phase === "player" ? getLegalActions(state) : null;
  const active = state.hands[state.activeHandIndex];
  const canDouble = !!legal?.canDouble && !!active && chips >= active.bet;
  const canSplit = !!legal?.canSplit && !!active && chips >= active.bet;
  const insuranceCost = Math.floor(state.baseBet / 2);
  const canInsure = !!legal?.canInsure && chips >= insuranceCost;
  const broke = chips < LOW_CHIPS_THRESHOLD && state.phase === "betting";

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl text-gradient-gold sm:text-3xl">Blackjack</h1>
          <p className="text-xs text-text-muted">
            {BLACKJACK_DECKS} baralhos · Blackjack 3:2 · banca fica em 17
          </p>
        </div>
        <div className="rounded-xl border border-primary/30 bg-surface/70 px-3 py-1.5 text-sm">
          Saldo:{" "}
          <span className="font-semibold tabular-nums text-primary">{formatChips(chips)}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[12rem_minmax(0,1fr)_12rem] lg:items-start xl:gap-8">
        {/* Esquerda: regras */}
        <div className="order-2 lg:order-1">
          <BlackjackRules />
        </div>

        {/* Centro: mesa com fichas e botões dentro */}
        <div className="order-1 lg:order-2">
          <BlackjackTable
            state={state}
            showResult={showResult}
            dealerVisible={dealerVisible}
            bet={bet}
            chips={chips}
            selectedChip={selectedChip}
            onAddChip={addSelectedChip}
            onSelectChip={(v) => {
              setSelectedChip(v);
              sound.play("click");
            }}
            onClear={() => setBet(0)}
            onDouble={doubleBet}
            onDeal={deal}
            legal={legal}
            canDouble={canDouble}
            canSplit={canSplit}
            canInsure={canInsure}
            insuranceCost={insuranceCost}
            onAction={act}
            broke={broke}
            onRebuy={onRebuy}
          />
        </div>

        {/* Direita: números que a banca sacou */}
        <div className="order-3">
          <ResultsHistory results={history} />
        </div>
      </div>
    </div>
  );
}
