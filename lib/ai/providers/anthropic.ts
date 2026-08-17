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
};

export function hasAnthropicKey() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function generateAnthropicText(options: AnthropicOptions) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Anthropic API key is not configured.");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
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
  return text;
}
