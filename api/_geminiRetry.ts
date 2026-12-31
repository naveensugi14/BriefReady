import { GoogleGenAI } from '@google/genai';

export const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
] as const;

const PER_ATTEMPT_TIMEOUT_MS = 14_000;
const TOTAL_BUDGET_MS = 42_000;
const RETRY_DELAY_MS = 350;

export function buildModelChain(primaryModel: string, extraFallbacksEnv?: string): string[] {
  const extra = (extraFallbacksEnv ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const chain: string[] = [];
  for (const candidate of [primaryModel.trim(), ...extra, ...DEFAULT_FALLBACK_MODELS]) {
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    chain.push(candidate);
  }
  return chain;
}

export function isTransientGeminiError(err: unknown): boolean {
  const errObj = err as { name?: string; status?: number; message?: string; code?: string } | null;
  const status = errObj?.status;
  const msg = String(errObj?.message ?? err ?? '');

  // Never retry bad credentials or invalid requests
  if (status === 400 || status === 401 || status === 403 || /api key not valid|invalid api key/i.test(msg)) {
    return false;
  }

  if (
    status === 404 ||
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true;
  }

  if (errObj?.name === 'AbortError') return true;

  return /unavailable|high demand|overloaded|resource_exhausted|rate limit|quota|timeout|timed out|fetch failed|econnreset|etimedout|socket hang up/i.test(
    msg
  );
}

export interface GenerateWithFailoverParams {
  apiKey: string;
  primaryModel: string;
  extraFallbacksEnv?: string;
  contents: string;
  systemInstruction: string;
  responseJsonSchema: unknown;
  temperature?: number;
  perAttemptTimeoutMs?: number;
  totalBudgetMs?: number;
  generateFn?: (
    model: string,
    abortSignal: AbortSignal
  ) => Promise<{ text?: string | null }>;
}

export interface GenerateWithFailoverResult {
  text: string;
  modelUsed: string;
  attempts: number;
  usedFallbackModel: boolean;
}

/**
 * Calls Gemini with a per-attempt timeout and automatic failover across
 * verified healthy Flash models when Google returns transient 503/429/timeout errors.
 * Rejects empty responses and retries on the next healthy model cleanly.
 */
export async function generateGeminiJsonWithFailover(
  params: GenerateWithFailoverParams
): Promise<GenerateWithFailoverResult> {
  const chain = buildModelChain(params.primaryModel, params.extraFallbacksEnv);
  const perAttemptMs = params.perAttemptTimeoutMs ?? PER_ATTEMPT_TIMEOUT_MS;
  const totalBudgetMs = params.totalBudgetMs ?? TOTAL_BUDGET_MS;
  const startedAt = Date.now();
  const ai = params.generateFn ? null : new GoogleGenAI({ apiKey: params.apiKey });

  let lastError: unknown = new Error('No Gemini models available to handle the request.');
  let attempts = 0;

  for (let i = 0; i < chain.length; i += 1) {
    const model = chain[i];
    const elapsed = Date.now() - startedAt;
    const remaining = totalBudgetMs - elapsed;
    if (remaining < 1_500 && attempts > 0) {
      break;
    }

    attempts += 1;
    const controller = new AbortController();
    const attemptBudget = Math.min(perAttemptMs, Math.max(1_500, remaining));
    const timeoutId = setTimeout(() => controller.abort(), attemptBudget);

    try {
      const response = params.generateFn
        ? await params.generateFn(model, controller.signal)
        : await ai!.models.generateContent({
            model,
            contents: params.contents,
            config: {
              systemInstruction: params.systemInstruction,
              temperature: params.temperature ?? 0.1,
              responseMimeType: 'application/json',
              responseJsonSchema: params.responseJsonSchema,
              abortSignal: controller.signal,
            },
          });

      const text = response.text?.trim();
      if (!text) {
        lastError = new Error(`Model ${model} returned an empty response.`);
        // Try next model if available
        if (i < chain.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
          continue;
        }
        throw lastError;
      }

      return {
        text,
        modelUsed: model,
        attempts,
        usedFallbackModel: model !== params.primaryModel.trim(),
      };
    } catch (err) {
      lastError = err;
      if (!isTransientGeminiError(err) || i === chain.length - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError;
}
