import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { logger } from "../../utils/logger";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const aiAvailable = (): boolean => env.groq.apiKey.length > 0;

const unavailable = (msg = "The AI service is temporarily unavailable. Please try again in a moment.") =>
  AppError.unavailable(msg, "AI_UNAVAILABLE");

/**
 * Single choke point for every Groq call. The API key is read from backend env only.
 * Retries 429 / 5xx / timeouts / network errors with exponential backoff.
 */
export const chatCompletion = async (
  messages: ChatMessage[],
  opts: CompletionOptions = {}
): Promise<string> => {
  if (!aiAvailable()) {
    throw AppError.unavailable("AI is not configured on the server (GROQ_API_KEY is missing).", "AI_NOT_CONFIGURED");
  }

  const body: Record<string, unknown> = {
    model: env.groq.model,
    messages,
    temperature: opts.temperature ?? 0.4,
    max_tokens: opts.maxTokens ?? 1500,
  };
  if (opts.json) body.response_format = { type: "json_object" };

  let lastError: unknown;
  for (let attempt = 0; attempt <= env.groq.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.groq.timeoutMs);
    try {
      const res = await fetch(`${env.groq.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.groq.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (res.ok) {
        const data: any = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text !== "string" || text.trim() === "") {
          throw new Error("Empty completion from Groq");
        }
        return text;
      }

      const retryable = res.status === 429 || res.status >= 500;
      const errBody = await res.text().catch(() => "");
      lastError = new Error(`Groq HTTP ${res.status}: ${errBody.slice(0, 300)}`);

      if (res.status === 401 || res.status === 403) {
        logger.error("Groq rejected the API key (check GROQ_API_KEY)");
        throw AppError.unavailable("AI service authentication failed. Contact the administrator.", "AI_AUTH_ERROR");
      }
      if (!retryable) {
        // 400 / 404 / 413 etc: our request is wrong (e.g. model name); retrying will not help
        logger.error("Groq request rejected", lastError);
        throw unavailable();
      }

      if (attempt < env.groq.maxRetries) {
        const retryAfter = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 8000)
          : 500 * 2 ** attempt;
        await sleep(wait);
        continue;
      }
    } catch (e: any) {
      if (e instanceof AppError) throw e;
      lastError = e;
      if (attempt < env.groq.maxRetries) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  logger.error("Groq request failed after retries", lastError);
  throw unavailable();
};

const stripFences = (text: string): string => {
  const t = text.trim();
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) return fenced[1];
  // fall back to the outermost JSON object
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  return start >= 0 && end > start ? t.slice(start, end + 1) : t;
};

/**
 * Calls Groq in JSON mode and validates the result against a zod schema.
 * One repair attempt is made if the model returns invalid JSON / wrong shape.
 */
export const chatJSON = async <S extends z.ZodTypeAny>(
  messages: ChatMessage[],
  schema: S,
  opts: Omit<CompletionOptions, "json"> = {}
): Promise<z.infer<S>> => {
  let convo = messages;
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await chatCompletion(convo, { ...opts, json: true });
    try {
      const parsed = schema.safeParse(JSON.parse(stripFences(raw)));
      if (parsed.success) return parsed.data;
      logger.warn(`Groq JSON failed validation (attempt ${attempt + 1}): ${parsed.error.issues[0]?.message}`);
      convo = [
        ...messages,
        { role: "assistant", content: raw.slice(0, 4000) },
        {
          role: "user",
          content: `Your JSON did not match the required schema (${parsed.error.issues
            .slice(0, 3)
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ")}). Return ONLY a corrected JSON object.`,
        },
      ];
    } catch {
      logger.warn(`Groq returned non-JSON output (attempt ${attempt + 1})`);
      convo = [
        ...messages,
        { role: "assistant", content: raw.slice(0, 4000) },
        { role: "user", content: "That was not valid JSON. Return ONLY a valid JSON object." },
      ];
    }
  }
  throw AppError.unavailable("The AI returned an unusable response. Please try again.", "AI_BAD_OUTPUT");
};
