"use client";

import { cn } from "@/lib/cn";

/** Interruptor on/off acessivel (role switch). */
export function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex h-7 w-12 shrink-0 items-center rounded-full border px-0.5 transition-colors",
        checked ? "border-primary bg-primary" : "border-border bg-white/10",
      )}
    >
      <span
        className={cn(
          "h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0",
        )}
      />
    </button>
  );
}

/** Slider tematico (input range estilizado). */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  "aria-label": ariaLabel,
  className,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  "aria-label"?: string;
  className?: string;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <input
      type="range"
      value={value}
      min={min}
      max={max}
      step={step}
      aria-label={ariaLabel}
      onChange={(e) => onChange(Number(e.target.value))}
      className={cn("casino-slider h-2 w-full cursor-pointer appearance-none rounded-full", className)}
      style={{
        background: `linear-gradient(90deg, rgb(var(--color-primary)) ${pct}%, rgb(255 255 255 / 0.14) ${pct}%)`,
      }}
    />
  );
}
