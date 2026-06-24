"use client";

import { useState } from "react";
import type { BotLevel } from "@/types/poker";
import { useCasinoStore, useHasHydrated } from "@/store/useCasinoStore";
import { POKER_MAX_BOTS, POKER_MIN_BOTS } from "@/lib/constants";
import { formatChips, cn } from "@/lib/cn";
import { ThemeSwitcher } from "@/components/ui/ThemeSwitcher";
import { Toggle, Slider } from "@/components/ui/Controls";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { sound } from "@/lib/sound";

const BOT_LEVELS: { id: BotLevel; name: string; desc: string }[] = [
  { id: "beginner", name: "Iniciante", desc: "Regras simples, joga só mãos fortes" },
  { id: "intermediate", name: "Intermédio", desc: "Pot odds, posição e bluff ocasional" },
  { id: "advanced", name: "Avançado", desc: "Equity (Monte Carlo) e agressividade variável" },
  { id: "pro", name: "Profissional (IA)", desc: "Usa a API da Claude quando ativa (com fallback)" },
];

export default function SettingsPage() {
  const hydrated = useHasHydrated();
  const settings = useCasinoStore((s) => s.settings);
  const stats = useCasinoStore((s) => s.stats);
  const updateSettings = useCasinoStore((s) => s.updateSettings);
  const resetProgress = useCasinoStore((s) => s.resetProgress);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!hydrated) {
    return <div className="py-20 text-center text-text-muted">A carregar…</div>;
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pt-6">
      <header>
        <h1 className="font-display text-4xl text-gradient-gold">Definições</h1>
        <p className="mt-1 text-text-muted">
          Personalize a sua experiência. Tudo fica guardado no seu navegador.
        </p>
      </header>

      <Section title="Tema" icon="🎨">
        <ThemeSwitcher />
      </Section>

      <Section title="Som & música" icon="🔊">
        <Row label="Efeitos sonoros" hint="Cartas, fichas e vitórias">
          <Toggle
            label="Efeitos sonoros"
            checked={settings.soundOn}
            onChange={(v) => {
              updateSettings({ soundOn: v });
              if (v) sound.play("chip");
            }}
          />
        </Row>
        <VolumeRow
          label="Volume dos efeitos"
          value={settings.volume}
          disabled={!settings.soundOn}
          onChange={(v) => updateSettings({ volume: v })}
        />
        <div className="h-px bg-border/60" />
        <Row label="Música de fundo" hint="Ambiente de casino em todo o site">
          <Toggle
            label="Música de fundo"
            checked={settings.musicOn}
            onChange={(v) => {
              sound.unlock();
              updateSettings({ musicOn: v });
            }}
          />
        </Row>
        <VolumeRow
          label="Volume da música"
          value={settings.musicVolume}
          disabled={!settings.musicOn}
          onChange={(v) => updateSettings({ musicVolume: v })}
        />
      </Section>

      <Section title="Poker" icon="♠">
        <Row label="Número de adversários" hint={`${POKER_MIN_BOTS} a ${POKER_MAX_BOTS} bots na mesa`}>
          <div className="flex gap-2">
            {Array.from({ length: POKER_MAX_BOTS - POKER_MIN_BOTS + 1 }, (_, i) => POKER_MIN_BOTS + i).map(
              (n) => {
                const active = settings.pokerBots === n;
                return (
                  <button
                    key={n}
                    onClick={() => {
                      updateSettings({ pokerBots: n });
                      sound.play("click");
                    }}
                    aria-pressed={active}
                    className={cn(
                      "h-11 w-11 rounded-xl border text-base font-bold transition-all active:scale-95",
                      active
                        ? "border-primary bg-primary/20 text-primary shadow-glow"
                        : "border-border bg-surface/60 text-text-muted hover:border-primary/50 hover:text-text",
                    )}
                  >
                    {n}
                  </button>
                );
              },
            )}
          </div>
        </Row>
        <Row label="Nível dos bots" stack>
          <div className="grid w-full gap-2 sm:grid-cols-2">
            {BOT_LEVELS.map((lvl) => {
              const active = settings.botLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  onClick={() => {
                    updateSettings({ botLevel: lvl.id });
                    sound.play("click");
                  }}
                  aria-pressed={active}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-all active:scale-[0.98]",
                    active
                      ? "border-primary bg-primary/10 shadow-glow"
                      : "border-border bg-surface/60 hover:border-primary/50",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[9px]",
                        active ? "border-primary bg-primary text-black" : "border-text-muted/50",
                      )}
                    >
                      {active ? "✓" : ""}
                    </span>
                    <span className="text-sm font-semibold">{lvl.name}</span>
                  </div>
                  <div className="mt-1 text-xs text-text-muted">{lvl.desc}</div>
                </button>
              );
            })}
          </div>
        </Row>
        <Row
          label="IA avançada (Profissional)"
          hint="Liga a decisão por API da Claude no nível Profissional. Sem chave, faz fallback para Avançado."
        >
          <Toggle
            label="IA avançada"
            checked={settings.aiEnabled}
            onChange={(v) => updateSettings({ aiEnabled: v })}
          />
        </Row>
      </Section>

      <Section title="Acessibilidade & privacidade" icon="⚙">
        <Row label="Reduzir animações" hint="Para menos movimento no ecrã">
          <Toggle
            label="Reduzir animações"
            checked={settings.reduceMotion}
            onChange={(v) => updateSettings({ reduceMotion: v })}
          />
        </Row>
        <Row label="Ocultar saldo" hint="Esconde o número de fichas na interface">
          <Toggle
            label="Ocultar saldo"
            checked={settings.hideBalance}
            onChange={(v) => updateSettings({ hideBalance: v })}
          />
        </Row>
      </Section>

      <Section title="Estatísticas" icon="📊">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Mãos de Poker" value={stats.pokerHandsPlayed} />
          <Stat label="Vitórias Poker" value={stats.pokerHandsWon} />
          <Stat label="Maior pote" value={stats.pokerBiggestPot} />
          <Stat label="Mãos de Blackjack" value={stats.blackjackHandsPlayed} />
          <Stat label="Blackjacks" value={stats.blackjackBlackjacks} />
          <Stat label="Pico de fichas" value={stats.peakChips} />
        </div>
      </Section>

      <Section title="Progresso" icon="↺">
        <Row label="Reiniciar progresso" hint="Repõe fichas e estatísticas. Não reversível.">
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            Reiniciar
          </Button>
        </Row>
      </Section>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reiniciar progresso?">
        <p className="text-text-muted">
          Isto repõe o seu saldo para o valor inicial e apaga todas as estatísticas. As
          preferências (tema, som) mantêm-se. Tem a certeza?
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              resetProgress();
              setConfirmReset(false);
              sound.play("click");
            }}
          >
            Sim, reiniciar
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-surface/40 p-5">
      <h2 className="mb-4 flex items-center gap-2 font-display text-xl text-primary">
        <span
          className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-sm ring-1 ring-primary/30"
          aria-hidden
        >
          {icon}
        </span>
        {title}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Row({
  label,
  hint,
  stack,
  children,
}: {
  label: string;
  hint?: string;
  stack?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex gap-3", stack ? "flex-col" : "flex-row items-center justify-between")}>
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function VolumeRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const pct = Math.round(value * 100);
  return (
    <div className={cn("flex items-center justify-between gap-3", disabled && "opacity-50")}>
      <div className="text-sm font-medium">{label}</div>
      <div className="flex w-52 items-center gap-2">
        <Slider
          aria-label={label}
          min={0}
          max={100}
          value={pct}
          onChange={(v) => onChange(v / 100)}
        />
        <span className="w-9 text-right text-xs tabular-nums text-text-muted">{pct}%</span>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-bg/40 p-3 text-center">
      <div className="font-display text-xl tabular-nums text-primary">{formatChips(value)}</div>
      <div className="mt-0.5 text-xs text-text-muted">{label}</div>
    </div>
  );
}
