export type GeminiOptions = {
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
};

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};

const REQUEST_TIMEOUT_MS = 20_000;

export function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
}

export async function generateGeminiText(options: GeminiOptions) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("Gemini API key is not configured.");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    // A stalled provider must not hold an admin request open; the router can
    // fall back to the other provider once this aborts.
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      generationConfig: {
        maxOutputTokens: options.maxTokens || 700,
        temperature: options.temperature ?? 0.35
      },
      contents: [
        {
          role: "user",
          parts: [{ text: `${options.system}\n\n${options.prompt}` }]
        }
      ]
    })
  });

  const data = (await response.json().catch(() => ({}))) as GeminiResponse;
  if (!response.ok) throw new Error(data.error?.message || "Gemini request failed.");

  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("\n").trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return {
    text,
    usage: data.usageMetadata
      ? {
          inputTokens: Number(data.usageMetadata.promptTokenCount) || 0,
          outputTokens: Number(data.usageMetadata.candidatesTokenCount) || 0
        }
      : undefined
  };
}
