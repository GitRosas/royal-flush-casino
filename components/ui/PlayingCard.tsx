"use client";

import { type Card, RANK_LABEL, SUIT_SYMBOL, isRedSuit } from "@/types/cards";
import { cn } from "@/lib/cn";

type CardSize = "xs" | "sm" | "md" | "lg" | "xl";

const WIDTHS: Record<CardSize, number> = { xs: 30, sm: 40, md: 52, lg: 66, xl: 82 };

interface PlayingCardProps {
  card?: Card | null;
  faceDown?: boolean;
  size?: CardSize;
  highlight?: boolean;
  dimmed?: boolean;
  /** Atraso da animacao de entrada (ms). */
  dealDelay?: number;
  animateDeal?: boolean;
  /** Vetor (px) de onde a carta "voa" — tipicamente do dealer ate ao lugar. */
  dealFrom?: { x: number; y: number; r?: number };
  className?: string;
}

export function PlayingCard({
  card,
  faceDown = false,
  size = "md",
  highlight = false,
  dimmed = false,
  dealDelay = 0,
  animateDeal = true,
  dealFrom,
  className,
}: PlayingCardProps) {
  const w = WIDTHS[size];
  const h = Math.round(w * 1.4);
  const red = card ? isRedSuit(card.suit) : false;
  const cornerFont = Math.max(9, Math.round(w * 0.26));
  const pipFont = Math.round(w * 0.62);

  const flying = animateDeal && !!dealFrom;
  const style: React.CSSProperties = {
    width: w,
    height: h,
    animationDelay: `${dealDelay}ms`,
  };
  if (flying) {
    (style as Record<string, string | number>)["--dx"] = `${dealFrom!.x}px`;
    (style as Record<string, string | number>)["--dy"] = `${dealFrom!.y}px`;
    (style as Record<string, string | number>)["--dr"] = `${dealFrom!.r ?? -8}deg`;
  }

  return (
    <div
      className={cn(
        "card-3d relative",
        animateDeal && (flying ? "animate-deal-fly" : "animate-deal-in"),
        className,
      )}
      style={style}
    >
      <div
        className="relative h-full w-full transition-transform duration-300"
        style={{
          transformStyle: "preserve-3d",
          transform: faceDown ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
      >
        {/* FRENTE */}
        <div
          className={cn(
            "backface-hidden absolute inset-0 flex flex-col justify-between rounded-[7px] bg-[#fbf8f0] p-1 ring-1 ring-black/15",
            highlight && "ring-2 ring-primary shadow-glow",
            dimmed && "opacity-55",
          )}
          style={{ color: red ? "#c0392b" : "#1a1a1a", boxShadow: "0 4px 10px -3px rgb(0 0 0 / 0.5)" }}
        >
          {card ? (
            <>
              <div className="flex flex-col items-center leading-none" style={{ fontSize: cornerFont, fontWeight: 700 }}>
                <span>{RANK_LABEL[card.rank]}</span>
                <span style={{ fontSize: cornerFont * 0.9 }}>{SUIT_SYMBOL[card.suit]}</span>
              </div>
              <div className="absolute inset-0 grid place-items-center" style={{ fontSize: pipFont, lineHeight: 1 }}>
                {SUIT_SYMBOL[card.suit]}
              </div>
              <div
                className="self-end leading-none"
                style={{ fontSize: cornerFont, fontWeight: 700, transform: "rotate(180deg)" }}
              >
                <div className="flex flex-col items-center">
                  <span>{RANK_LABEL[card.rank]}</span>
                  <span style={{ fontSize: cornerFont * 0.9 }}>{SUIT_SYMBOL[card.suit]}</span>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* VERSO */}
        <div
          className="backface-hidden absolute inset-0 rounded-[7px] ring-1 ring-black/30"
          style={{
            transform: "rotateY(180deg)",
            background:
              "repeating-linear-gradient(45deg, rgb(var(--color-rail)) 0 6px, rgb(var(--color-felt-edge)) 6px 12px)",
            boxShadow: "0 4px 10px -3px rgb(0 0 0 / 0.5)",
          }}
        >
          <div className="absolute inset-[3px] rounded-[5px] border border-primary/50" />
          <div className="absolute inset-0 grid place-items-center">
            <div
              className="rounded-full px-2 py-0.5 text-primary"
              style={{ fontSize: Math.round(w * 0.3), border: "1px solid rgb(var(--color-primary) / 0.6)" }}
            >
              ♣
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Espaco reservado (carta ausente) na mesa. */
export function CardSlot({ size = "md" }: { size?: CardSize }) {
  const w = WIDTHS[size];
  const h = Math.round(w * 1.4);
  return (
    <div
      className="rounded-[7px] border border-dashed border-white/15 bg-black/10"
      style={{ width: w, height: h }}
      aria-hidden
    />
  );
}
