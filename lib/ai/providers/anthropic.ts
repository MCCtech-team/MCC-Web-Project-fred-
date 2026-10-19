export type AnthropicOptions = {
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
};

type AnthropicContentBlock = {
  type?: string;
  text?: string;
};

type AnthropicResponse = {
  content?: AnthropicContentBlock[];
  error?: { message?: string };
  usage?: { input_tokens?: number; output_tokens?: number };
};

const REQUEST_TIMEOUT_MS = 20_000;

export function hasAnthropicKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function generateAnthropicText(options: AnthropicOptions) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Anthropic API key is not configured.");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    // Without a timeout a stalled provider keeps the admin request open until
    // the platform kills it, and the fallback provider is never tried.
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest",
      max_tokens: options.maxTokens || 700,
      temperature: options.temperature ?? 0.35,
      system: options.system,
      messages: [{ role: "user", content: options.prompt }]
    })
  });

  const data = (await response.json().catch(() => ({}))) as AnthropicResponse;
  if (!response.ok) throw new Error(data.error?.message || "Anthropic request failed.");

  const text = data.content?.map((block) => block.text || "").join("\n").trim();
  if (!text) throw new Error("Anthropic returned an empty response.");
  return {
    text,
    // The billed unit is tokens, not requests. Report it so the caller can
    // record the real spend instead of guessing from request counts.
    usage: data.usage
      ? {
          inputTokens: Number(data.usage.input_tokens) || 0,
          outputTokens: Number(data.usage.output_tokens) || 0
        }
      : undefined
  };
}
