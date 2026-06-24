import { NextResponse } from "next/server";
import type { AiDecisionInput, AiDecisionOutput, PokerActionType } from "@/types/poker";
import { RANK_LABEL, SUIT_SYMBOL } from "@/types/cards";
import { AI_MODEL, AI_TIMEOUT_MS } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_ACTIONS: PokerActionType[] = [
  "fold",
  "check",
  "call",
  "bet",
  "raise",
  "all-in",
];

function fmtCards(cards: AiDecisionInput["holeCards"]): string {
  if (!cards?.length) return "(nenhuma)";
  return cards.map((c) => `${RANK_LABEL[c.rank]}${SUIT_SYMBOL[c.suit]}`).join(" ");
}

const SYSTEM_PROMPT = `You are a world-class professional No-Limit Texas Hold'em poker player.
You will receive the current decision state. Respond with the single best action.

Rules:
- Respond with ONLY a JSON object, no markdown, no extra text.
- Schema: {"action": "fold"|"check"|"call"|"bet"|"raise"|"all-in", "amount"?: number, "reasoning"?: string}
- "amount" is REQUIRED for "bet" and "raise": it is the TOTAL chips your street bet should reach (not the increment). It must be between minRaiseTo and maxRaiseTo (inclusive).
- Use "check" only when toCall is 0. Use "call" to match toCall. Use "all-in" to commit your whole stack.
- Respect the betting limits exactly. Play sound, profitable poker (consider pot odds, position, and hand strength). Keep reasoning under 15 words.`;

export async function POST(req: Request) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ source: "fallback", reason: "no-key" }, { status: 200 });
  }

  let input: AiDecisionInput;
  try {
    input = (await req.json()) as AiDecisionInput;
  } catch {
    return NextResponse.json({ source: "fallback", reason: "bad-input" }, { status: 200 });
  }

  const userContent = [
    `Street: ${input.street}`,
    `Your hole cards: ${fmtCards(input.holeCards)}`,
    `Community cards: ${fmtCards(input.community)}`,
    `Pot: ${input.pot}`,
    `To call: ${input.toCall}`,
    `Min raise to: ${input.minRaiseTo}`,
    `Max raise to (all-in): ${input.maxRaiseTo}`,
    `Big blind: ${input.bigBlind}`,
    `Your stack: ${input.myStack}`,
    `Position: ${input.position}`,
    `Active players: ${input.numActivePlayers}`,
    `Betting history this hand: ${input.betHistory?.join(" | ") || "(none)"}`,
    ``,
    `Return ONLY the JSON action.`,
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || AI_MODEL,
        max_tokens: 200,
        temperature: 0.2,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userContent }],
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { source: "fallback", reason: `http-${res.status}` },
        { status: 200 },
      );
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = data.content?.map((b) => b.text ?? "").join("") ?? "";
    const parsed = extractJson(text);

    if (!parsed || !VALID_ACTIONS.includes(parsed.action)) {
      return NextResponse.json(
        { source: "fallback", reason: "invalid-json" },
        { status: 200 },
      );
    }

    // Sanidade dos limites (o cliente revalida contra o estado real).
    let amount = typeof parsed.amount === "number" ? Math.round(parsed.amount) : undefined;
    if ((parsed.action === "bet" || parsed.action === "raise") && amount != null) {
      amount = Math.max(input.minRaiseTo, Math.min(input.maxRaiseTo, amount));
    }

    const out: AiDecisionOutput = {
      action: parsed.action,
      amount,
      reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning.slice(0, 120) : undefined,
      source: "ai",
    };
    return NextResponse.json(out, { status: 200 });
  } catch (err) {
    const reason = err instanceof Error && err.name === "AbortError" ? "timeout" : "error";
    return NextResponse.json({ source: "fallback", reason }, { status: 200 });
  } finally {
    clearTimeout(timer);
  }
}

/** Extrai o primeiro objeto JSON do texto (tolera cercas de codigo). */
function extractJson(
  text: string,
): { action: PokerActionType; amount?: number; reasoning?: string } | null {
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}
