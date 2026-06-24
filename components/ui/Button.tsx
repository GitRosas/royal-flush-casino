"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "gold" | "ghost" | "danger" | "success" | "subtle";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const VARIANTS: Record<Variant, string> = {
  gold: "bg-primary text-black hover:bg-primary-soft shadow-glow font-semibold",
  primary:
    "bg-accent/90 text-white hover:bg-accent shadow-[0_4px_14px_-2px_rgb(0_0_0/0.4)]",
  success: "bg-win/90 text-black hover:bg-win font-semibold",
  danger: "bg-lose/90 text-white hover:bg-lose font-semibold",
  ghost:
    "bg-surface/70 text-text hover:bg-surface-2 border border-border backdrop-blur",
  subtle: "bg-white/5 text-text hover:bg-white/10 border border-white/10",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3 text-sm gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-14 px-7 text-base gap-2.5",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "ghost", size = "md", className, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex select-none items-center justify-center rounded-xl font-medium tracking-wide transition-all duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100",
          VARIANTS[variant],
          SIZES[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
