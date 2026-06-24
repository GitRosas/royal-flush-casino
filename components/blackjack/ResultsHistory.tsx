"use client";

import { cn } from "@/lib/cn";

export interface RoundResult {
  /** Total final da banca (o "número" que saiu). */
  dealerTotal: number;
  /** Rebentou? (mostra com X). */
  dealerBust: boolean;
  outcome: "win" | "lose" | "push";
}

const STYLE: Record<RoundResult["outcome"], string> = {
  win: "bg-win/25 text-win ring-win/50",
  lose: "bg-lose/25 text-lose ring-lose/50",
  push: "bg-white/10 text-text-muted ring-white/20",
};

export function ResultsHistory({ results }: { results: RoundResult[] }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
        Banca
      </h3>
      {results.length === 0 ? (
        <p className="text-xs text-text-muted">Ainda sem rondas.</p>
      ) : (
        <div className="grid grid-cols-4 gap-1.5">
          {results.slice(0, 24).map((r, i) => (
            <div
              key={i}
              title={r.outcome === "win" ? "Ganhou" : r.outcome === "lose" ? "Perdeu" : "Empate"}
              className={cn(
                "grid aspect-square place-items-center rounded-lg text-sm font-bold tabular-nums ring-1",
                STYLE[r.outcome],
              )}
            >
              {r.dealerBust ? `${r.dealerTotal}✗` : r.dealerTotal}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
