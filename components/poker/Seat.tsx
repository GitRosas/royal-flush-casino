"use client";

import type { PokerActionType, PokerPlayer } from "@/types/poker";
import { PlayingCard, CardSlot } from "@/components/ui/PlayingCard";
import { formatChips, cn } from "@/lib/cn";

interface SeatProps {
  player: PokerPlayer;
  isActive: boolean;
  isThinking: boolean;
  isButton: boolean;
  isWinner: boolean;
  reveal: boolean;
  handNumber: number;
  dealFrom?: { x: number; y: number; r?: number };
  dealBaseDelay?: number;
  /** Mão atual do humano ao vivo (par, dois pares, ...). */
  liveHand?: string | null;
  /** Layout compacto (ecrãs pequenos). */
  compact?: boolean;
  style?: React.CSSProperties;
}

const ACTION_LABEL: Record<PokerActionType, string> = {
  fold: "Desiste",
  check: "Passa",
  call: "Iguala",
  bet: "Aposta",
  raise: "Sobe",
  "all-in": "All-in",
};

const ACTION_STYLE: Record<PokerActionType, string> = {
  fold: "bg-white/5 text-text-muted",
  check: "bg-info/15 text-info",
  call: "bg-info/20 text-info",
  bet: "bg-primary/20 text-primary",
  raise: "bg-primary/25 text-primary",
  "all-in": "bg-lose/90 text-white",
};

export function Seat({
  player,
  isActive,
  isThinking,
  isButton,
  isWinner,
  reveal,
  handNumber,
  dealFrom,
  dealBaseDelay = 0,
  liveHand,
  compact = false,
  style,
}: SeatProps) {
  const folded = player.status === "folded";
  const busted = player.status === "busted";
  const showFaces = player.isHuman || (reveal && !folded && player.holeCards.length > 0);
  const hasCards = player.holeCards.length > 0 && !busted;
  const mucking = folded && hasCards;
  const cardSize = player.isHuman ? (compact ? "sm" : "md") : compact ? "xs" : "sm";

  const muckVars = dealFrom
    ? ({
        "--dx": `${dealFrom.x}px`,
        "--dy": `${dealFrom.y}px`,
        "--dr": `${(dealFrom.r ?? 0) + 12}deg`,
      } as React.CSSProperties)
    : undefined;

  return (
    <div
      className={cn(
        "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center",
        compact ? "w-[5.5rem] gap-0.5" : "w-32 gap-1",
      )}
      style={style}
    >
      {/* Cartas */}
      <div
        className={cn("flex gap-1", mucking && "animate-muck")}
        style={mucking ? muckVars : undefined}
      >
        {hasCards ? (
          player.holeCards.map((c, i) => (
            <PlayingCard
              key={`${handNumber}-${i}`}
              card={mucking ? undefined : showFaces ? c : undefined}
              faceDown={mucking ? true : !showFaces}
              size={cardSize}
              animateDeal={!mucking}
              dealFrom={dealFrom}
              dealDelay={dealBaseDelay + i * 70}
              highlight={isWinner && showFaces}
            />
          ))
        ) : (
          <>
            <CardSlot size={cardSize} />
            <CardSlot size={cardSize} />
          </>
        )}
      </div>

      {/* Cartao do jogador */}
      <div
        className={cn(
          "relative w-full rounded-xl border bg-surface/90 px-2 py-1.5 text-center shadow-card backdrop-blur transition-all",
          isActive ? "border-primary shadow-glow" : "border-border",
          isWinner && "animate-winner-glow border-win ring-2 ring-win",
          (folded || busted) && "opacity-60",
        )}
      >
        {isActive && (
          <span className="absolute -inset-0.5 -z-10 animate-pulse-ring rounded-xl" />
        )}
        <div className="flex items-center justify-center gap-1">
          <span className="text-sm" aria-hidden>{player.avatar}</span>
          <span className="truncate text-xs font-semibold">{player.name}</span>
          {isButton && (
            <span
              className="grid h-4 w-4 place-items-center rounded-full bg-primary text-[9px] font-bold text-black ring-1 ring-black/20"
              title="Botão do dealer"
            >
              D
            </span>
          )}
        </div>
        <div className="text-xs tabular-nums text-primary">
          {busted ? "Sem fichas" : formatChips(player.stack)}
        </div>
      </div>

      {/* Mão atual do humano (ao vivo) — junto ao nome e fichas */}
      {!reveal && liveHand && !folded && (
        <span className="animate-fade-in rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary ring-1 ring-primary/30">
          {liveHand}
        </span>
      )}

      {/* Estado: a pensar / ação (o valor apostado aparece nas fichas na mesa) */}
      <div className="flex h-6 items-center gap-1">
        {isThinking ? (
          <span className="animate-pulse rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary ring-1 ring-primary/30">
            a pensar…
          </span>
        ) : player.lastAction ? (
          <span
            className={cn(
              "animate-pop-in rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
              ACTION_STYLE[player.lastAction],
            )}
          >
            {ACTION_LABEL[player.lastAction]}
          </span>
        ) : null}
      </div>

      {reveal && player.showdownLabel && !folded && (
        <span className="animate-fade-in rounded-md bg-bg/90 px-2 py-0.5 text-[10px] text-primary">
          {player.showdownLabel}
        </span>
      )}
    </div>
  );
}
