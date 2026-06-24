"use client";

import type { Card } from "@/types/cards";
import type { HandOutcome } from "@/types/blackjack";
import { handValue } from "@/lib/blackjack";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { formatChips, cn } from "@/lib/cn";

const OUTCOME: Record<HandOutcome, { label: string; cls: string } | null> = {
  win: { label: "Ganhou", cls: "bg-win/90 text-black" },
  blackjack: { label: "Blackjack!", cls: "bg-primary text-black" },
  lose: { label: "Perdeu", cls: "bg-lose/90 text-white" },
  bust: { label: "Rebentou", cls: "bg-lose/90 text-white" },
  push: { label: "Empate", cls: "bg-white/20 text-text" },
  surrender: { label: "Rendeu", cls: "bg-white/20 text-text" },
  pending: null,
};

interface HandViewProps {
  cards: Card[];
  /** Esconde a 2.ª carta (carta tapada do dealer). */
  hideHole?: boolean;
  active?: boolean;
  outcome?: HandOutcome;
  bet?: number;
  size?: "md" | "lg";
  /** Vetor (px) de onde as cartas voam (do shoe ate a mao). */
  dealFrom?: { x: number; y: number; r?: number };
}

export function HandView({
  cards,
  hideHole = false,
  active = false,
  outcome = "pending",
  bet,
  size = "lg",
  dealFrom,
}: HandViewProps) {
  const visible = hideHole ? cards.slice(0, 1) : cards;
  const v = handValue(visible);
  const badge = hideHole
    ? `${v.total}`
    : v.isBlackjack
      ? "BJ"
      : v.isBust
        ? `${v.total} ✗`
        : v.soft && v.total <= 21
          ? `${v.total - 10}/${v.total}`
          : `${v.total}`;
  const oc = OUTCOME[outcome];

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-2xl p-2 transition-all",
        active && "bg-primary/10 ring-1 ring-primary",
      )}
    >
      <div className="flex -space-x-3 sm:-space-x-2">
        {cards.map((card, i) => (
          <PlayingCard
            key={i}
            card={card}
            faceDown={hideHole && i === 1}
            size={size}
            dealFrom={dealFrom}
            dealDelay={i * 130}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-bg/80 px-2.5 py-0.5 text-sm font-semibold tabular-nums ring-1 ring-white/10">
          {badge}
        </span>
        {bet != null && bet > 0 && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs tabular-nums text-primary">
            {formatChips(bet)}
          </span>
        )}
        {oc && (
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", oc.cls)}>
            {oc.label}
          </span>
        )}
      </div>
    </div>
  );
}
