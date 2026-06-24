"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

const RANKINGS: { name: string; example: string; hint: string }[] = [
  { name: "Royal Flush", example: "A♠ K♠ Q♠ J♠ 10♠", hint: "A-10 do mesmo naipe" },
  { name: "Straight Flush", example: "9♥ 8♥ 7♥ 6♥ 5♥", hint: "5 seguidas, mesmo naipe" },
  { name: "Quadra", example: "K♠ K♥ K♦ K♣ 4", hint: "4 cartas iguais" },
  { name: "Full House", example: "Q Q Q · 7 7", hint: "Trio + par" },
  { name: "Cor (Flush)", example: "A♦ J♦ 9♦ 6♦ 3♦", hint: "5 do mesmo naipe" },
  { name: "Sequência", example: "8♣ 7♥ 6♠ 5♦ 4♣", hint: "5 seguidas" },
  { name: "Trio", example: "9 9 9 · K 2", hint: "3 cartas iguais" },
  { name: "Dois Pares", example: "J J · 4 4 · A", hint: "Dois pares" },
  { name: "Par", example: "10 10 · K 7 3", hint: "Um par" },
  { name: "Carta Alta", example: "A K 9 5 2", hint: "Nada combina" },
];

export function HandRankings({ defaultOpen = true }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-2xl border border-border bg-surface/40">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3 py-2.5 text-left"
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Ranking das mãos
        </span>
        <span
          className={cn(
            "text-text-muted transition-transform",
            open ? "rotate-180" : "rotate-0",
          )}
          aria-hidden
        >
          ▾
        </span>
      </button>

      {open && (
        <ol className="flex flex-col gap-1 px-3 pb-3">
          {RANKINGS.map((r, i) => (
            <li
              key={r.name}
              className="flex items-center gap-2 rounded-lg bg-bg/40 px-2 py-1.5"
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold leading-tight">{r.name}</div>
                <div className="truncate text-[10px] text-text-muted">{r.example}</div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
