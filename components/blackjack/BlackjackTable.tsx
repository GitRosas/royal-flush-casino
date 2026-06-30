"use client";

import type {
  BlackjackActionType,
  BlackjackLegalActions,
  BlackjackState,
} from "@/types/blackjack";
import { Chip } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { useElementSize } from "@/lib/useElementSize";
import { useIsMobile } from "@/lib/useMediaQuery";
import { formatChips, cn } from "@/lib/cn";
import { BLACKJACK_CHIP_VALUES } from "@/lib/constants";
import { HandView } from "./Hand";

interface BlackjackTableProps {
  state: BlackjackState;
  showResult: boolean;
  /** Quantas cartas da banca já estão visíveis (revelação carta a carta). */
  dealerVisible: number;
  // aposta
  bet: number;
  chips: number;
  selectedChip: number;
  onAddChip: () => void;
  onSelectChip: (v: number) => void;
  onClear: () => void;
  onDouble: () => void;
  onDeal: () => void;
  // jogo
  legal: BlackjackLegalActions | null;
  canDouble: boolean;
  canSplit: boolean;
  canInsure: boolean;
  insuranceCost: number;
  onAction: (a: BlackjackActionType) => void;
  // sem fichas
  broke: boolean;
  onRebuy: () => void;
}

export function BlackjackTable(props: BlackjackTableProps) {
  const { state, showResult, bet, onAddChip } = props;
  const bettingPhase = state.phase === "betting";
  const showHands = !bettingPhase && state.dealer.length > 0;
  const [ref, size] = useElementSize<HTMLDivElement>();
  const cardSize = useIsMobile() ? "md" : "lg"; // cartas menores no telemóvel

  const shoe = { x: size.w * 0.86, y: size.h * 0.13 };
  const dealerFrom = { x: shoe.x - size.w * 0.5, y: shoe.y - size.h * 0.24, r: 8 };
  const playerFrom = { x: shoe.x - size.w * 0.5, y: shoe.y - size.h * 0.58, r: 10 };

  // Na fase final, a banca revela carta a carta (o valor soma à medida).
  const dealerCards =
    state.phase === "done"
      ? state.dealer.slice(0, Math.max(2, props.dealerVisible))
      : state.dealer;

  return (
    <div ref={ref} className="animate-table-in mx-auto w-full max-w-4xl">
      <div className="felt relative flex min-h-[34rem] flex-col overflow-hidden rounded-[32px] border border-primary/20 p-3 sm:min-h-[36rem] sm:p-5">
        {/* Texto impresso no feltro (decorativo, atrás de tudo) */}
        <svg
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
          aria-hidden
        >
          <defs>
            <path id="bjArc1" d="M 110 300 Q 500 210 890 300" fill="none" />
            <path id="bjArc2" d="M 140 344 Q 500 268 860 344" fill="none" />
          </defs>
          <use href="#bjArc1" stroke="rgb(var(--color-primary))" strokeOpacity="0.16" strokeWidth="2" fill="none" />
          <text
            style={{ fill: "rgb(var(--color-primary))", fontFamily: "var(--font-display)" }}
            fillOpacity="0.8"
            fontSize="33"
            fontWeight="700"
            letterSpacing="3"
          >
            <textPath href="#bjArc1" startOffset="50%" textAnchor="middle">
              BLACKJACK PAGA 3 : 2
            </textPath>
          </text>
          <text style={{ fill: "rgb(var(--color-text))" }} fillOpacity="0.45" fontSize="18" letterSpacing="1.5">
            <textPath href="#bjArc2" startOffset="50%" textAnchor="middle">
              A BANCA FICA EM 17 · SEGURO PAGA 2 : 1
            </textPath>
          </text>
        </svg>

        <Shoe />

        {/* Banca (topo) */}
        <div className="relative z-10 flex flex-col items-center gap-1">
          <span className="rounded-full bg-bg/50 px-3 py-0.5 text-[10px] uppercase tracking-widest text-text-muted">
            Banca
          </span>
          {showHands ? (
            <HandView cards={dealerCards} hideHole={state.dealerHoleHidden} size={cardSize} dealFrom={dealerFrom} />
          ) : (
            <div className="h-24" />
          )}
        </div>

        {/* Meio: aposta / mãos / resultado */}
        <div
          className="relative z-10 flex flex-1 flex-col items-center justify-center gap-2 py-1"
          onClick={bettingPhase && !props.broke ? onAddChip : undefined}
          role={bettingPhase && !props.broke ? "button" : undefined}
          aria-label={bettingPhase ? "Adicionar ficha à aposta" : undefined}
          style={{ cursor: bettingPhase && !props.broke ? "pointer" : "default" }}
        >
          {bettingPhase && !props.broke && (
            <div className="mt-auto flex flex-col items-center gap-2 pb-1">
              <span className="animate-pulse text-xs text-primary/90">
                Toque na mesa para apostar
              </span>
              <div className="grid h-[88px] w-[88px] place-items-center rounded-full border-2 border-dashed border-primary/50">
                {bet > 0 ? (
                  <Chip value={bet} size={62} />
                ) : (
                  <span className="text-[10px] uppercase tracking-wider text-primary/60">Aposta</span>
                )}
              </div>
            </div>
          )}

          {showHands && (
            <div className="flex flex-wrap items-end justify-center gap-3">
              {state.hands.map((h, i) => (
                <HandView
                  key={i}
                  cards={h.cards}
                  active={state.phase === "player" && i === state.activeHandIndex}
                  outcome={showResult ? h.outcome : "pending"}
                  bet={h.bet}
                  size={cardSize}
                  dealFrom={playerFrom}
                />
              ))}
            </div>
          )}

          {state.phase === "done" && showResult && state.message && (
            <span className="animate-pop-in rounded-xl bg-bg/85 px-5 py-2 font-display text-xl text-primary shadow-glow ring-1 ring-primary/40">
              {state.message}
            </span>
          )}
        </div>

        {/* Controlos — dentro da mesa, em baixo */}
        <div className="relative z-10 mt-1">
          <Controls {...props} />
        </div>
      </div>
    </div>
  );
}

function Controls(props: BlackjackTableProps) {
  const { state, broke, onRebuy } = props;

  if (broke && state.phase === "betting") {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-black/25 p-3 text-center backdrop-blur">
        <p className="text-sm text-text-muted">Ficou sem fichas suficientes.</p>
        <Button variant="gold" onClick={onRebuy}>
          Recarregar fichas
        </Button>
      </div>
    );
  }

  if (state.phase === "betting") return <BettingControls {...props} />;

  if (state.phase === "player" && state.insuranceOffered) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-black/25 p-3 text-center backdrop-blur">
        <p className="text-sm">
          A banca mostra um Ás. Fazer <strong>seguro</strong> por {formatChips(props.insuranceCost)}?
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => props.onAction("decline-insurance")}>
            Não
          </Button>
          <Button variant="gold" disabled={!props.canInsure} onClick={() => props.onAction("insurance")}>
            Fazer seguro
          </Button>
        </div>
      </div>
    );
  }

  if (state.phase === "player" && props.legal) {
    const { legal, canDouble, canSplit, onAction } = props;
    return (
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/25 p-2.5 backdrop-blur sm:grid-cols-4">
        <Button variant="primary" size="lg" disabled={!legal.canHit} onClick={() => onAction("hit")}>
          Pedir
        </Button>
        <Button variant="gold" size="lg" disabled={!legal.canStand} onClick={() => onAction("stand")}>
          Ficar
        </Button>
        <Button variant="ghost" size="lg" disabled={!canDouble} onClick={() => onAction("double")}>
          Dobrar
        </Button>
        <Button variant="ghost" size="lg" disabled={!canSplit} onClick={() => onAction("split")}>
          Dividir
        </Button>
      </div>
    );
  }

  // done (a revelar / a preparar)
  return <div className="h-14" />;
}

function BettingControls(props: BlackjackTableProps) {
  const { bet, chips, selectedChip, onSelectChip, onClear, onDouble, onDeal } = props;
  const canDeal = bet > 0 && bet <= chips;
  const canDouble = bet > 0 && bet < chips; // só faz sentido se houver margem

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-black/25 p-3 backdrop-blur">
      {/* Rack de fichas — clicar seleciona a denominação */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {BLACKJACK_CHIP_VALUES.map((v) => {
          const active = v === selectedChip;
          return (
            <button
              key={v}
              onClick={() => onSelectChip(v)}
              aria-pressed={active}
              aria-label={`Selecionar ficha de ${v}`}
              className={cn(
                "relative rounded-full transition-transform",
                active ? "-translate-y-1 scale-110" : "opacity-70 hover:opacity-100",
              )}
            >
              <Chip value={v} size={46} />
              {active && <span className="absolute -inset-1 -z-10 rounded-full ring-2 ring-primary" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onClear}
          disabled={bet === 0}
          className="h-12 rounded-xl border border-white/15 bg-black/30 px-4 text-sm font-medium transition-colors hover:bg-black/40 disabled:opacity-30"
        >
          Limpar
        </button>
        <button
          onClick={onDeal}
          disabled={!canDeal}
          className={cn(
            "group relative h-12 flex-1 overflow-hidden rounded-xl text-lg font-extrabold tracking-wide text-black transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
            "bg-gradient-to-b from-primary-soft to-primary shadow-glow hover:from-primary hover:to-primary-soft",
          )}
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          ▶ JOGAR
        </button>
        <button
          onClick={onDouble}
          disabled={!canDouble}
          aria-label="Duplicar a aposta"
          title="Duplicar a aposta na mesa"
          className="h-12 rounded-xl border border-primary/40 bg-primary/10 px-4 text-base font-extrabold tabular-nums text-primary transition-colors hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-30"
        >
          ×2
        </button>
      </div>
      {bet > chips && <p className="text-center text-xs text-lose">Fichas insuficientes.</p>}
    </div>
  );
}

/** Sabot (card shoe) estilizado no canto superior direito. */
function Shoe() {
  return (
    <div className="absolute right-[5%] top-[6%] z-0 h-12 w-16 -rotate-6" aria-hidden>
      <div
        className="absolute inset-0 rounded-md ring-1 ring-black/40"
        style={{ background: "linear-gradient(135deg, rgb(var(--color-rail)), rgb(var(--color-felt-edge)))" }}
      />
      <div className="absolute inset-x-1 top-1 h-2 rounded-sm bg-primary/40" />
      <div
        className="absolute -bottom-1 left-2 h-8 w-5 rounded-[3px] bg-[#fbf8f0] ring-1 ring-black/30"
        style={{ transform: "rotate(6deg)" }}
      />
    </div>
  );
}
