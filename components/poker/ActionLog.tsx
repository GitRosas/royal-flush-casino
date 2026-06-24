"use client";

import { useEffect, useRef } from "react";
import type { ActionLogEntry } from "@/types/poker";

export function ActionLog({ entries }: { entries: ActionLogEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [entries]);

  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
        Histórico da mão
      </h3>
      <div ref={ref} className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1 text-sm lg:max-h-[26rem]">
        {entries.length === 0 ? (
          <p className="text-text-muted">Sem ações ainda.</p>
        ) : (
          entries.map((e) => (
            <div key={e.id} className="leading-snug">
              {e.playerId === "system" ? (
                <span className="text-primary/80">{e.text}</span>
              ) : (
                <>
                  <span className="font-medium text-text">{e.playerName}</span>{" "}
                  <span className="text-text-muted">{e.text}</span>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
