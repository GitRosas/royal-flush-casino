"use client";

import Link from "next/link";
import { useCasinoStore, useHasHydrated } from "@/store/useCasinoStore";
import { LOW_CHIPS_THRESHOLD } from "@/lib/constants";
import { formatChips, cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { sound } from "@/lib/sound";

export default function LobbyPage() {
  const hydrated = useHasHydrated();
  const chips = useCasinoStore((s) => s.chips);
  const stats = useCasinoStore((s) => s.stats);
  const rebuy = useCasinoStore((s) => s.rebuy);
  const hideBalance = useCasinoStore((s) => s.settings.hideBalance);
  const updateSettings = useCasinoStore((s) => s.updateSettings);
  const activeGame = useCasinoStore((s) => s.activeGame);

  // Só permite recarregar no lobby quando NENHUM jogo é dono da carteira — senão
  // dava para repor fichas com uma mão a decorrer (fichas vivas no pote/ronda).
  const low = hydrated && chips < LOW_CHIPS_THRESHOLD && activeGame === null;

  return (
    <div className="flex flex-col gap-8 pt-4 sm:gap-10">
      {/* ============================ HERO ============================ */}
      <section className="relative overflow-hidden rounded-3xl border border-primary/25 px-5 py-12 text-center sm:rounded-[2rem] sm:px-6 sm:py-20">
        {/* fundos / brilhos */}
        <div className="pointer-events-none absolute inset-0 bg-surface/40" />
        <div className="pointer-events-none absolute inset-0 [background:radial-gradient(700px_340px_at_50%_-5%,rgb(var(--color-primary)/0.22),transparent_70%),radial-gradient(600px_300px_at_0%_100%,rgb(var(--color-accent)/0.16),transparent_60%)]" />
        {/* naipes decorativos a flutuar */}
        <SuitDeco />

        <div className="relative">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-bg/50 px-4 py-1 text-xs uppercase tracking-[0.3em] text-primary/90">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            Mesa aberta · fichas de brincadeira
          </p>
          <h1 className="text-gold-shimmer font-display text-5xl font-bold leading-none drop-shadow sm:text-7xl lg:text-8xl">
            Royal&nbsp;Flush
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-text-muted sm:mt-5 sm:text-lg">
            O seu casino privado. Enfrente adversários de{" "}
            <span className="text-text">Inteligência Artificial</span> no Poker e no Blackjack,
            com a emoção de um casino a sério — <span className="text-text">sem nunca</span>{" "}
            arriscar dinheiro real.
          </p>

          {/* Saldo */}
          <div className="mt-9 flex flex-col items-center gap-4">
            <button
              onClick={() => updateSettings({ hideBalance: !hideBalance })}
              title={hideBalance ? "Mostrar saldo" : "Ocultar saldo"}
              className="group flex items-center gap-3 rounded-2xl border border-primary/40 bg-bg/60 px-7 py-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-glow"
            >
              <Chip value={1000} size={40} showValue={false} />
              <div className="text-left">
                <div className="text-[11px] uppercase tracking-wider text-text-muted">
                  O seu saldo
                </div>
                <div className="font-display text-4xl leading-tight tabular-nums text-gradient-gold">
                  {!hydrated ? "—" : hideBalance ? "••••" : formatChips(chips)}
                </div>
              </div>
              <span className="ml-1 text-xs text-text-muted">fichas</span>
            </button>

            {/* CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {low ? (
                <Button
                  variant="gold"
                  size="lg"
                  onClick={() => {
                    rebuy();
                    sound.play("chip");
                  }}
                >
                  🎁 Recarregar fichas grátis
                </Button>
              ) : (
                <>
                  <Link
                    href="/poker"
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-primary-soft to-primary px-7 text-base font-bold tracking-wide text-black shadow-glow transition-transform hover:scale-[1.03] active:scale-100"
                  >
                    ♠ Jogar Poker
                  </Link>
                  <Link
                    href="/blackjack"
                    className="inline-flex h-12 items-center gap-2 rounded-xl border border-primary/40 bg-surface/70 px-7 text-base font-semibold text-text transition-colors hover:border-primary/70"
                  >
                    ♣ Jogar Blackjack
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ============================ JOGOS ============================ */}
      <section className="grid gap-5 md:grid-cols-2">
        <GameCard
          href="/poker"
          title="Poker"
          subtitle="Texas Hold'em · No Limit"
          icon="♠"
          glow="rgb(var(--color-accent) / 0.25)"
          description="Mesa até 6 lugares com blinds, side pots e showdown a sério."
          features={["Botão rotativo & blinds", "Side pots reais", "4 níveis de IA"]}
        />
        <GameCard
          href="/blackjack"
          title="Blackjack"
          subtitle="Regras de casino · 6 baralhos"
          icon="♣"
          glow="rgb(var(--color-lose) / 0.22)"
          description="Hit, Stand, Double, Split e Seguro contra a banca."
          features={["Blackjack paga 3:2", "Banca fica em 17", "Seguro 2:1"]}
        />
      </section>

      {/* ======================= PORQUÊ JOGAR ======================= */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Feature icon="🤖" title="IA a sério" text="Bots por equity + Claude" />
        <Feature icon="🏆" title="Sobe de stack" text="Mesas competitivas" />
        <Feature icon="🎨" title="4 temas" text="Visual topo de gama" />
        <Feature icon="🔒" title="100% fictício" text="Sem dinheiro real" />
      </section>

      {/* ======================= ESTATÍSTICAS ======================= */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          As suas estatísticas
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Mãos de Poker" value={hydrated ? stats.pokerHandsPlayed : 0} />
          <StatCard label="Maior pote" value={hydrated ? stats.pokerBiggestPot : 0} />
          <StatCard label="Mãos de Blackjack" value={hydrated ? stats.blackjackHandsPlayed : 0} />
          <StatCard label="Pico de fichas" value={hydrated ? stats.peakChips : 0} />
        </div>
      </section>

      <p className="text-center text-xs text-text-muted">
        🔒 Jogo de entretenimento com fichas fictícias. Não envolve dinheiro real, pagamentos
        nem registo de dados.
      </p>
    </div>
  );
}

function SuitDeco() {
  const suits = [
    { s: "♠", cls: "left-[6%] top-[18%] text-7xl", delay: "0s" },
    { s: "♥", cls: "right-[8%] top-[12%] text-6xl", delay: "1.4s" },
    { s: "♦", cls: "left-[14%] bottom-[12%] text-5xl", delay: "0.8s" },
    { s: "♣", cls: "right-[12%] bottom-[16%] text-7xl", delay: "2s" },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {suits.map((x, i) => (
        <span
          key={i}
          className={cn("animate-floaty absolute font-display text-primary/10", x.cls)}
          style={{ animationDelay: x.delay }}
        >
          {x.s}
        </span>
      ))}
    </div>
  );
}

function GameCard({
  href,
  title,
  subtitle,
  description,
  icon,
  glow,
  features,
}: {
  href: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  glow: string;
  features: string[];
}) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-3xl border border-border bg-surface/50 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-glow sm:p-7"
    >
      {/* naipe gigante de fundo */}
      <span className="pointer-events-none absolute -bottom-10 -right-4 select-none font-display text-[12rem] leading-none text-text opacity-[0.05] transition-all duration-300 group-hover:opacity-[0.09]">
        {icon}
      </span>
      {/* brilho de cor */}
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-3xl transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: glow }}
      />

      <div className="relative">
        <div className="mb-4 flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-bg/60 text-4xl text-primary ring-1 ring-primary/30 transition-shadow group-hover:shadow-glow">
            {icon}
          </div>
          <div>
            <h2 className="font-display text-3xl leading-none">{title}</h2>
            <p className="mt-1 text-xs uppercase tracking-wider text-primary/80">{subtitle}</p>
          </div>
        </div>

        <p className="text-sm text-text-muted">{description}</p>

        <ul className="mt-4 flex flex-wrap gap-2">
          {features.map((f) => (
            <li
              key={f}
              className="rounded-full border border-border bg-bg/40 px-3 py-1 text-xs text-text-muted"
            >
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary/15 px-5 py-2.5 font-semibold text-primary ring-1 ring-primary/30 transition-colors group-hover:bg-primary/25">
          Entrar na mesa
          <span className="transition-transform group-hover:translate-x-1">→</span>
        </div>
      </div>
    </Link>
  );
}

function Feature({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-4 text-center">
      <div className="text-2xl" aria-hidden>
        {icon}
      </div>
      <div className="mt-1 text-sm font-semibold">{title}</div>
      <div className="text-xs text-text-muted">{text}</div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-4 text-center transition-colors hover:border-primary/40">
      <div className="font-display text-2xl tabular-nums text-primary">{formatChips(value)}</div>
      <div className="mt-1 text-xs text-text-muted">{label}</div>
    </div>
  );
}
