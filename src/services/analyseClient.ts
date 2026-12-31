import {
  AnalyseErrorResponseSchema,
  AnalyseSuccessResponseSchema,
  MAX_REQUEST_LENGTH,
  type AnalyseErrorCode,
} from '@/schemas/analysis';
import { deriveChecklistFromRequirements } from '@/lib/analysis/buildAnalysisArtifacts';
import { maskPii } from '@/lib/privacy/maskPii';
import { validateAiAnalysis } from '@/lib/validation/validateAnalysis';
import type { AnalysisResult } from '@/types/brief';

const CLIENT_TIMEOUT_MS = 48_000;
const MIN_REQUEST_LENGTH = 15;

export type AnalyseClientOutcome =
  | { ok: true; result: AnalysisResult }
  | { ok: false; code: AnalyseErrorCode; message: string; canUseFallback: boolean };

export async function analyseClientRequest(originalRequest: string): Promise<AnalyseClientOutcome> {
  const trimmed = originalRequest.trim();

  if (!trimmed) {
    return {
      ok: false,
      code: 'EMPTY_INPUT',
      message: 'Please paste a client project request before clicking Analyse Request.',
      canUseFallback: false,
    };
  }

  if (trimmed.length < MIN_REQUEST_LENGTH) {
    return {
      ok: false,
      code: 'INVALID_REQUEST',
      message: `Please include a bit more detail (at least ${MIN_REQUEST_LENGTH} characters) so BriefReady can extract real deliverables, features, and gaps.`,
      canUseFallback: false,
    };
  }

  if (trimmed.length > MAX_REQUEST_LENGTH) {
    return {
      ok: false,
      code: 'INPUT_TOO_LONG',
      message: `Your request is ${trimmed.length.toLocaleString()} characters long. Please shorten it to ${MAX_REQUEST_LENGTH.toLocaleString()} characters or fewer.`,
      canUseFallback: false,
    };
  }

  // Mask PII on the client before it leaves the browser (defense in depth)
  const { maskedText, redactions } = maskPii(originalRequest);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/analyse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestText: maskedText }),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let payload: unknown = null;

    if (rawText) {
      try {
        payload = JSON.parse(rawText);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const errorParsed = AnalyseErrorResponseSchema.safeParse(payload);
      if (errorParsed.success) {
        return {
          ok: false,
          code: errorParsed.data.code,
          message: errorParsed.data.error,
          canUseFallback: true,
        };
      }

      if (response.status === 404) {
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message:
            'The /api/analyse serverless endpoint is unavailable on this server. Run with Vercel CLI (vercel dev) for live Gemini analysis, or use the rule-based fallback below.',
          canUseFallback: true,
        };
      }

      return {
        ok: false,
        code: 'API_ERROR',
        message: `Analysis endpoint returned HTTP ${response.status}. Your input is preserved — you can retry or use the rule-based fallback.`,
        canUseFallback: true,
      };
    }

    const parsedSuccess = AnalyseSuccessResponseSchema.safeParse(payload);
    if (!parsedSuccess.success) {
      return {
        ok: false,
        code: 'INVALID_AI_RESPONSE',
        message:
          'Received an invalid analysis response from the server. It was rejected before rendering.',
        canUseFallback: true,
      };
    }

    // Re-run deterministic quote & negation checks client-side against maskedText
    const recheck = validateAiAnalysis(parsedSuccess.data.analysis, maskedText);
    if (!recheck.valid) {
      return {
        ok: false,
        code: 'INVALID_AI_RESPONSE',
        message: `Server analysis failed client-side verification: ${recheck.error}`,
        canUseFallback: true,
      };
    }

    const checklist = deriveChecklistFromRequirements(recheck.analysis.requirements);
    const totalRedactions = {
      emails: Math.max(redactions.emails, parsedSuccess.data.meta.redactions.emails),
      phones: Math.max(redactions.phones, parsedSuccess.data.meta.redactions.phones),
    };

    const result: AnalysisResult = {
      source: 'gemini',
      projectTitle: recheck.analysis.projectTitle,
      summary: recheck.analysis.summary,
      originalRequest,
      requirements: recheck.analysis.requirements,
      vagueTerms: recheck.analysis.vagueTerms,
      checklist,
      warnings: recheck.analysis.warnings,
      meta: {
        redactions: totalRedactions,
        rejectedQuotesCount: Math.max(
          parsedSuccess.data.meta.rejectedQuotesCount,
          recheck.rejectedQuotesCount
        ),
        negationFlaggedCount: Math.max(
          parsedSuccess.data.meta.negationFlaggedCount,
          recheck.negationFlaggedCount
        ),
        contradictionCount: Math.max(
          parsedSuccess.data.meta.contradictionCount,
          recheck.contradictionCount
        ),
        model: parsedSuccess.data.meta.model,
      },
      analysedAt: parsedSuccess.data.analysedAt,
    };

    return { ok: true, result };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: isAbort
        ? 'The analysis request timed out. Your input is preserved — please retry or run the rule-based fallback.'
        : 'Unable to reach /api/analyse. Check your connection (or use `vercel dev` locally), or run the rule-based fallback.',
      canUseFallback: true,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
