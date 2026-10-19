import { generateAnthropicText, hasAnthropicKey } from "./providers/anthropic";
import { generateGeminiText, hasGeminiKey } from "./providers/gemini";

export type AiProviderName = "anthropic" | "gemini";

export type AiRouterOptions = {
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
};

export type AiUsage = { inputTokens: number; outputTokens: number };

export type AiRouterResult = {
  ok: boolean;
  text: string;
  provider: AiProviderName | "fallback";
  error?: string;
  usage?: AiUsage;
};

export function activeAiProvider(): AiProviderName {
  return process.env.AI_PROVIDER === "gemini" ? "gemini" : "anthropic";
}

export function configuredAiProviders() {
  return {
    active: activeAiProvider(),
    anthropic: hasAnthropicKey(),
    gemini: hasGeminiKey()
  };
}

async function tryProvider(provider: AiProviderName, options: AiRouterOptions) {
  return provider === "gemini" ? generateGeminiText(options) : generateAnthropicText(options);
}

function providerAvailable(provider: AiProviderName) {
  return provider === "gemini" ? hasGeminiKey() : hasAnthropicKey();
}

export async function generateAiText(options: AiRouterOptions): Promise<AiRouterResult> {
  const selected = activeAiProvider();
  const fallback: AiProviderName = selected === "anthropic" ? "gemini" : "anthropic";
  const errors: string[] = [];

  for (const provider of [selected, fallback]) {
    if (!providerAvailable(provider)) continue;
    try {
      const result = await tryProvider(provider, options);
      return { ok: true, text: result.text, provider, usage: result.usage };
    } catch (error) {
      errors.push(`${provider}: ${error instanceof Error ? error.message : "request failed"}`);
    }
  }

  return {
    ok: false,
    text: "AI is not available right now. Please review this item manually.",
    provider: "fallback",
    error: errors.join(" | ") || "No AI provider key configured."
  };
}
