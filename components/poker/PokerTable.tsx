"use client";

import type { PokerState } from "@/types/poker";
import { PlayingCard, CardSlot } from "@/components/ui/PlayingCard";
import { ChipStack } from "@/components/ui/Chip";
import { formatChips, cn } from "@/lib/cn";
import { useElementSize } from "@/lib/useElementSize";
import { useIsMobile } from "@/lib/useMediaQuery";
import { describeCurrentHand } from "@/lib/poker/evaluator";
import { Seat } from "./Seat";

interface PokerTableProps {
  state: PokerState;
  reveal: boolean;
  winnerIds: Set<string>;
  /** Mostra o ecrã inicial "Jogar" enquanto a mesa está em espera (idle). */
  onStart?: () => void;
}

const STREET_LABEL: Record<string, string> = {
  preflop: "Pré-flop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
  showdown: "Showdown",
};

export function PokerTable({ state, reveal, winnerIds, onStart }: PokerTableProps) {
  const n = state.players.length;
  const [ref, size] = useElementSize<HTMLDivElement>();
  const human = state.players.find((p) => p.isHuman);
  const showStart = state.phase === "idle" && !!onStart;
  // Ecrãs pequenos (telemóvel): mesa em retrato + lugares/cartas mais pequenos.
  const compact = useIsMobile();

  // Posicao do croupier (topo-centro) — origem das cartas distribuidas.
  const dealer = { x: size.w * 0.5, y: size.h * (compact ? 0.07 : 0.1) };

  const seatPct = (i: number) => {
    const angle = ((90 + (360 / n) * i) * Math.PI) / 180;
    // No compacto, mais espalhamento vertical e menos horizontal (evita sobreposição).
    const rx = compact ? 39 : 44;
    const ry = compact ? 43 : 40;
    return { left: 50 + rx * Math.cos(angle), top: 50 + ry * Math.sin(angle) };
  };
  // Topo efetivo do lugar (o humano é subido para a mão ficar visível).
  const seatTopPct = (i: number, isHuman: boolean) =>
    isHuman ? Math.min(seatPct(i).top, 84) : seatPct(i).top;
  const seatStyle = (i: number, isHuman: boolean): React.CSSProperties => ({
    left: `${seatPct(i).left}%`,
    top: `${seatTopPct(i, isHuman)}%`,
  });
  const dealFromSeat = (i: number) => {
    const p = seatPct(i);
    // Usa o topo EFETIVO (ajustado) para a origem coincidir com a posição real.
    const topPct = seatTopPct(i, state.players[i].isHuman);
    return {
      x: dealer.x - (size.w * p.left) / 100,
      y: dealer.y - (size.h * topPct) / 100,
      r: i % 2 ? 7 : -7,
    };
  };

  const center = { x: size.w * 0.5, y: size.h * 0.44 };
  const communityFrom = { x: dealer.x - center.x, y: dealer.y - center.y, r: -4 };

  return (
    <div
      ref={ref}
      className={cn(
        "animate-table-in relative mx-auto w-full max-w-5xl",
        compact ? "aspect-[5/6]" : "aspect-[16/10]",
      )}
    >
      {/* Feltro */}
      <div className="felt absolute inset-0 rounded-[48%] border border-primary/20" />

      {/* Croupier (lugar do dealer) */}
      <DealerSpot />

      {/* Centro: pote + cartas comunitarias */}
      <div className="absolute left-1/2 top-[44%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2">
        <div className="rounded-full bg-bg/70 px-4 py-1 text-center ring-1 ring-primary/30">
          <div className="text-[10px] uppercase tracking-wider text-text-muted">
            {STREET_LABEL[state.street] ?? ""} · Pote
          </div>
          <div className="font-display text-xl tabular-nums text-primary">
            {formatChips(state.pot)}
          </div>
        </div>

        {state.pot > 0 && (
          <div className="animate-chip-drop">
            <ChipStack amount={state.pot} size={26} />
          </div>
        )}

        <div className={cn("flex", compact ? "gap-1" : "gap-1.5")}>
          {Array.from({ length: 5 }).map((_, i) => {
            const card = state.community[i];
            return card ? (
              <PlayingCard
                key={i}
                card={card}
                size={compact ? "sm" : "md"}
                dealFrom={communityFrom}
                dealDelay={i * 90}
              />
            ) : (
              <CardSlot key={i} size={compact ? "sm" : "md"} />
            );
          })}
        </div>

        {state.pots.length > 1 && (
          <div className="mt-1 flex flex-wrap justify-center gap-1">
            {state.pots.map((p, i) => (
              <span key={i} className="rounded bg-bg/70 px-2 py-0.5 text-[10px] text-text-muted">
                {p.label}: {formatChips(p.amount)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Lugares */}
      {state.players.map((p, i) => {
        const active = state.phase === "betting" && state.toActIndex === i;
        return (
          <Seat
            key={p.id}
            player={p}
            isActive={active}
            isThinking={active && !p.isHuman}
            isButton={state.buttonIndex === i}
            isWinner={winnerIds.has(p.id)}
            reveal={reveal}
            handNumber={state.handNumber}
            dealFrom={dealFromSeat(i)}
            dealBaseDelay={i * 45}
            liveHand={
              p.isHuman && p.holeCards.length === 2 && state.phase !== "handComplete"
                ? describeCurrentHand(p.holeCards, state.community)
                : null
            }
            compact={compact}
            style={seatStyle(i, p.isHuman)}
          />
        );
      })}

      {/* Fichas apostadas por cada jogador (entre o lugar e o pote) */}
      {state.players.map((p, i) => {
        if (p.streetBet <= 0) return null;
        const sp = seatPct(i);
        const left = sp.left + (50 - sp.left) * 0.42;
        const top = sp.top + (44 - sp.top) * 0.42;
        return (
          <div
            key={`bet-${p.id}`}
            className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <div className="animate-chip-drop">
              <ChipStack amount={p.streetBet} size={18} />
            </div>
            <span className="rounded bg-bg/85 px-1.5 text-[10px] font-semibold tabular-nums text-primary ring-1 ring-primary/30">
              {formatChips(p.streetBet)}
            </span>
          </div>
        );
      })}

      {/* Ecrã inicial — só começa a jogar (e a apostar) quando clicares. */}
      {showStart && (
        <div className="absolute inset-0 z-30 grid place-items-center rounded-[48%] bg-black/60 px-6 text-center backdrop-blur-sm">
          <div className="animate-pop-in flex max-w-xs flex-col items-center gap-3">
            <span className="text-4xl text-primary" aria-hidden>
              ♠
            </span>
            <h2 className="font-display text-2xl text-gradient-gold">Mesa de Poker</h2>
            <p className="text-xs text-text-muted">
              Texas Hold&apos;em · No Limit · Blinds {state.smallBlind}/{state.bigBlind}
              <br />
              {human ? `As suas fichas: ${formatChips(human.stack)}` : ""}
            </p>
            <button
              onClick={onStart}
              className="group relative mt-1 h-12 overflow-hidden rounded-xl bg-gradient-to-b from-primary-soft to-primary px-10 text-lg font-extrabold tracking-wide text-black shadow-glow transition-transform hover:scale-[1.03] active:scale-100"
            >
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              ▶ JOGAR
            </button>
            <p className="text-[11px] text-text-muted">
              Só entra na mão (e nas blinds) depois de clicar.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** O croupier no topo da mesa, com o baralho de onde saem as cartas. */
function DealerSpot() {
  return (
    <div className="absolute left-1/2 top-[3%] flex -translate-x-1/2 flex-col items-center gap-1">
      <div className="flex items-center gap-2 rounded-full border border-primary/30 bg-bg/70 px-3 py-1 backdrop-blur">
        <span className="text-lg" aria-hidden>
          🤵
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">
          Dealer
        </span>
        {/* Baralho */}
        <div className="relative h-7 w-5" aria-hidden>
          {[0, 1, 2].map((k) => (
            <div
              key={k}
              className="absolute h-7 w-5 rounded-[3px] ring-1 ring-black/30"
              style={{
                left: k,
                top: -k,
                background:
                  "repeating-linear-gradient(45deg, rgb(var(--color-rail)) 0 4px, rgb(var(--color-felt-edge)) 4px 8px)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
