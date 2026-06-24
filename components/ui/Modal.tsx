"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title?: string;
  children: React.ReactNode;
  /** Impede fechar ao clicar fora / Escape. */
  dismissable?: boolean;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  dismissable = true,
  className,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissable) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissable, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
        onClick={() => dismissable && onClose?.()}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "animate-pop-in relative z-10 w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl outline-none",
          className,
        )}
      >
        {title && (
          <h2 className="mb-4 font-display text-2xl text-gradient-gold">{title}</h2>
        )}
        {children}
      </div>
    </div>
  );
}
