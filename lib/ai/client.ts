import type { AiDecisionInput, AiDecisionOutput } from "@/types/poker";
import { AI_TIMEOUT_MS } from "@/lib/constants";

/**
 * Pede a jogada a IA (rota server-side). Devolve null para sinalizar que o
 * chamador deve usar o fallback local (nivel Avancado). Nunca lanca — o jogo
 * nao pode bloquear por causa da IA.
 */
export async function requestAiAction(
  input: AiDecisionInput,
): Promise<AiDecisionOutput | null> {
  const controller = new AbortController();
  // Um pouco mais que o timeout do servidor, como rede de seguranca.
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS + 1500);
  try {
    const res = await fetch("/api/ai-action", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AiDecisionOutput & { source?: string };
    if (data && data.source === "ai" && data.action) return data;
    return null; // servidor sinalizou fallback
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
