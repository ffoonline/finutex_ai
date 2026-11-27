import "server-only";
import { env } from "@/lib/env";

export class AiProviderError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

async function call(path: string, body: unknown, timeoutMs: number) {
  const key = env.openaiKey();
  if (!key) throw new AiProviderError("OPENAI_API_KEY is not configured");
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(`${env.openaiBaseUrl()}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (response.ok) return response.json();
      const text = await response.text().catch(() => "");
      // Never surface the response body verbatim beyond a short, key-free summary.
      const summary = text.replace(/sk-[A-Za-z0-9_-]+/g, "sk-***").slice(0, 300);
      lastError = new AiProviderError(`AI provider returned ${response.status}: ${summary}`, response.status);
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      lastError = error instanceof Error ? new AiProviderError(error.name === "TimeoutError" ? "AI provider timed out" : error.message) : error;
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
  throw lastError instanceof Error ? lastError : new AiProviderError("AI provider request failed");
}

export async function chatJson(messages: ChatMessage[], schema: { name: string; strict: boolean; schema: unknown }) {
  const model = env.openaiModel();
  const started = Date.now();
  const json = (await call(
    "/chat/completions",
    {
      model,
      messages,
      response_format: { type: "json_schema", json_schema: schema },
      max_completion_tokens: 2000,
    },
    30_000,
  )) as {
    choices?: { message?: { content?: string | null; refusal?: string | null }; finish_reason?: string }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const choice = json.choices?.[0];
  if (choice?.message?.refusal) throw new AiProviderError(`Model refused: ${choice.message.refusal.slice(0, 200)}`);
  const content = choice?.message?.content;
  if (!content) throw new AiProviderError(`Model returned no content (finish_reason: ${choice?.finish_reason ?? "unknown"})`);
  return {
    content,
    model,
    latencyMs: Date.now() - started,
    usage: { prompt: json.usage?.prompt_tokens ?? null, completion: json.usage?.completion_tokens ?? null },
  };
}

export async function embedTexts(texts: string[]) {
  const model = env.openaiEmbeddingModel();
  const json = (await call("/embeddings", { model, input: texts }, 20_000)) as { data?: { index: number; embedding: number[] }[] };
  const data = (json.data ?? []).sort((a, b) => a.index - b.index).map((item) => item.embedding);
  if (data.length !== texts.length) throw new AiProviderError("Embedding response size mismatch");
  return { model, vectors: data };
}

export async function pingOpenAi() {
  const key = env.openaiKey();
  if (!key) throw new AiProviderError("OPENAI_API_KEY is not configured");
  const response = await fetch(`${env.openaiBaseUrl()}/models/${encodeURIComponent(env.openaiModel())}`, {
    headers: { authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) throw new AiProviderError(`Model check failed (${response.status})`, response.status);
  return { model: env.openaiModel() };
}
