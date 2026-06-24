"use client";

import { useEffect, useState } from "react";
import type { LegalActions, PokerAction, PokerState } from "@/types/poker";
import { Button } from "@/components/ui/Button";
import { Slider } from "@/components/ui/Controls";
import { formatChips } from "@/lib/cn";

interface ActionControlsProps {
  state: PokerState;
  legal: LegalActions;
  onAction: (action: PokerAction) => void;
}

export function ActionControls({ state, legal, onAction }: ActionControlsProps) {
  const { canFold, canCheck, canCall, callAmount, canBet, canRaise, minRaiseTo, maxRaiseTo } =
    legal;
  const canRaiseOrBet = canBet || canRaise;
  const [raiseTo, setRaiseTo] = useState(minRaiseTo);

  useEffect(() => {
    setRaiseTo(minRaiseTo);
  }, [minRaiseTo, maxRaiseTo, state.toActIndex, state.handNumber]);

  const clamp = (v: number) => Math.max(minRaiseTo, Math.min(maxRaiseTo, Math.round(v)));
  const quick = (target: number) => setRaiseTo(clamp(target));

  const potRaise = state.currentBet + (state.pot + callAmount);
  const halfPotRaise = state.currentBet + (state.pot + callAmount) / 2;

  const confirmRaise = () => {
    if (raiseTo >= maxRaiseTo) onAction({ type: "all-in" });
    else onAction({ type: canBet ? "bet" : "raise", amount: raiseTo });
  };

  return (
    <div className="rounded-2xl border border-border bg-surface/70 p-3 backdrop-blur sm:p-4">
      <div className="flex flex-col gap-3">
        {/* Linha de botoes principais */}
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="danger"
            size="lg"
            disabled={!canFold}
            onClick={() => onAction({ type: "fold" })}
          >
            Desistir
          </Button>

          {canCheck ? (
            <Button variant="ghost" size="lg" onClick={() => onAction({ type: "check" })}>
              Passar
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              disabled={!canCall}
              onClick={() => onAction({ type: "call" })}
            >
              Igualar
              <span className="ml-1 tabular-nums opacity-90">{formatChips(callAmount)}</span>
            </Button>
          )}

          <Button
            variant="gold"
            size="lg"
            disabled={!canRaiseOrBet}
            onClick={confirmRaise}
          >
            {canBet ? "Apostar" : "Subir"}
            {canRaiseOrBet && (
              <span className="ml-1 tabular-nums">{formatChips(raiseTo)}</span>
            )}
          </Button>
        </div>

        {/* Slider + atalhos */}
        {canRaiseOrBet && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <Slider
                aria-label="Valor da aposta"
                min={minRaiseTo}
                max={maxRaiseTo}
                value={raiseTo}
                onChange={(v) => setRaiseTo(clamp(v))}
              />
              <input
                type="number"
                aria-label="Valor exato da aposta"
                className="w-24 rounded-lg border border-border bg-bg/60 px-2 py-1.5 text-right text-sm tabular-nums outline-none focus-visible:border-primary"
                value={raiseTo}
                min={minRaiseTo}
                max={maxRaiseTo}
                onChange={(e) => setRaiseTo(clamp(Number(e.target.value)))}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <QuickBtn label="½ Pote" onClick={() => quick(halfPotRaise)} disabled={halfPotRaise > maxRaiseTo} />
              <QuickBtn label="Pote" onClick={() => quick(potRaise)} disabled={potRaise > maxRaiseTo} />
              <QuickBtn label="Mín." onClick={() => quick(minRaiseTo)} />
              <QuickBtn label="All-in" onClick={() => quick(maxRaiseTo)} highlight />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function QuickBtn({
  label,
  onClick,
  disabled,
  highlight,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-30 ${
        highlight
          ? "border-primary/60 bg-primary/15 text-primary hover:bg-primary/25"
          : "border-border bg-bg/50 hover:bg-white/5"
      }`}
    >
      {label}
    </button>
  );
}
