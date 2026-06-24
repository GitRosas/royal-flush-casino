"use client";

const RULES: { icon: string; text: string }[] = [
  { icon: "♠", text: "Blackjack natural paga 3:2" },
  { icon: "♥", text: "Vitória normal paga 1:1" },
  { icon: "♦", text: "Empate (push) devolve a aposta" },
  { icon: "♣", text: "A banca pede até 16 e fica em 17" },
  { icon: "♠", text: "Seguro paga 2:1 (banca com Ás)" },
  { icon: "♥", text: "Pode dobrar e dividir pares" },
];

export function BlackjackRules() {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
        Regras
      </h3>
      <ul className="flex flex-col gap-1.5">
        {RULES.map((r, i) => (
          <li key={i} className="flex items-start gap-2 rounded-lg bg-bg/40 px-2 py-1.5 text-xs">
            <span className="text-primary" aria-hidden>{r.icon}</span>
            <span className="leading-snug">{r.text}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 px-1 text-[10px] leading-snug text-text-muted">
        Figuras valem 10. O Ás vale 1 ou 11.
      </p>
    </div>
  );
}
