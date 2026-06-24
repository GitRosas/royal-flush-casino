"use client";

import { chipColorFor, chipBreakdown } from "@/lib/constants";
import { cn } from "@/lib/cn";

interface ChipProps {
  value: number;
  size?: number;
  /** Mostrar o valor no centro. */
  showValue?: boolean;
  className?: string;
}

/** Ficha de casino (CSS puro), cor consoante a denominacao. */
export function Chip({ value, size = 44, showValue = true, className }: ChipProps) {
  const { bg, ring, text } = chipColorFor(value);
  return (
    <div
      className={cn("relative shrink-0 rounded-full", className)}
      style={{
        width: size,
        height: size,
        background: bg,
        boxShadow: `0 2px 6px rgb(0 0 0 / 0.45), inset 0 0 0 2px ${ring}`,
      }}
      aria-hidden
    >
      {/* tracos da borda */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `repeating-conic-gradient(${ring} 0deg 14deg, transparent 14deg 36deg)`,
          WebkitMask:
            "radial-gradient(circle, transparent 60%, #000 61%, #000 78%, transparent 79%)",
          mask: "radial-gradient(circle, transparent 60%, #000 61%, #000 78%, transparent 79%)",
        }}
      />
      <div
        className="absolute inset-[18%] rounded-full"
        style={{ boxShadow: `inset 0 0 0 1px ${ring}`, background: bg }}
      />
      {showValue && (
        <span
          className="absolute inset-0 grid place-items-center font-semibold"
          style={{ color: text, fontSize: size * 0.28 }}
        >
          {value >= 1000 ? `${value / 1000}K` : value}
        </span>
      )}
    </div>
  );
}

/** Pilha de fichas representando um montante (varias denominacoes). */
export function ChipStack({ amount, size = 34 }: { amount: number; size?: number }) {
  const stacks = chipBreakdown(amount, 4);
  if (amount <= 0) return null;
  return (
    <div className="flex items-end gap-1.5">
      {stacks.map(({ denom, count }, i) => (
        <div key={`${denom}-${i}`} className="relative" style={{ height: size + (count - 1) * 4 }}>
          {Array.from({ length: count }).map((_, j) => (
            <div
              key={j}
              className="absolute left-0"
              style={{ bottom: j * 4, zIndex: j }}
            >
              <Chip value={denom} size={size} showValue={j === count - 1} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
