import {
  AnalyseErrorResponseSchema,
  MAX_REQUEST_LENGTH,
  ReplySuccessResponseSchema,
  type AnalyseErrorCode,
} from '@/schemas/analysis';
import { maskPii } from '@/lib/privacy/maskPii';
import { verifyReplyUpdates } from '@/lib/reply-loop/replyLoop';
import type {
  ClarificationQuestion,
  ClientReplyRecord,
  ProposedBriefUpdate,
  RequirementItem,
} from '@/types/brief';

const CLIENT_TIMEOUT_MS = 30_000;

export type AnalyseReplyOutcome =
  | {
      ok: true;
      replyRecord: ClientReplyRecord;
      proposedUpdates: ProposedBriefUpdate[];
      answeredQuestionIds: string[];
    }
  | {
      ok: false;
      code: AnalyseErrorCode;
      message: string;
      canUseFallback: boolean;
    };

export async function analyseClientReply(params: {
  replyText: string;
  replyId: string;
  replyLabel: string;
  originalRequest: string;
  existingRequirements: RequirementItem[];
  openQuestions: ClarificationQuestion[];
}): Promise<AnalyseReplyOutcome> {
  const trimmed = params.replyText.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'EMPTY_INPUT',
      message: 'Please paste the client reply before submitting.',
      canUseFallback: false,
    };
  }
  if (trimmed.length > MAX_REQUEST_LENGTH) {
    return {
      ok: false,
      code: 'INPUT_TOO_LONG',
      message: `Reply is too long (maximum ${MAX_REQUEST_LENGTH.toLocaleString()} characters).`,
      canUseFallback: false,
    };
  }

  const maskedReply = maskPii(params.replyText);
  const maskedOriginal = maskPii(params.originalRequest);
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch('/api/analyse-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        replyText: maskedReply.maskedText,
        originalRequest: maskedOriginal.maskedText,
        existingRequirements: params.existingRequirements.map((r) => ({
          id: r.id,
          category: r.category,
          classification: r.classification,
          description: r.description,
        })),
        openQuestions: params.openQuestions
          .filter((q) => q.status !== 'answered')
          .map((q) => ({
            id: q.id,
            question: q.question,
            relatedCategory: q.relatedCategory,
          })),
      }),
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
      const parsedError = AnalyseErrorResponseSchema.safeParse(payload);
      if (parsedError.success) {
        return {
          ok: false,
          code: parsedError.data.code,
          message: parsedError.data.error,
          canUseFallback: true,
        };
      }
      if (response.status === 404) {
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message:
            'The /api/analyse-reply endpoint is unavailable on this server. Run with `vercel dev` for live Gemini reply analysis, or use the rule-based fallback below.',
          canUseFallback: true,
        };
      }
      return {
        ok: false,
        code: 'API_ERROR',
        message: `Reply endpoint returned HTTP ${response.status}. Your reply is preserved — retry or use the rule-based fallback.`,
        canUseFallback: true,
      };
    }

    const parsed = ReplySuccessResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'INVALID_AI_RESPONSE',
        message: 'Server returned an invalid reply-analysis response. Rejected safely.',
        canUseFallback: true,
      };
    }

    // Verify reply quotations strictly against the CLIENT REPLY source text ONLY
    const replySource = {
      id: params.replyId,
      label: params.replyLabel,
      text: maskedReply.maskedText,
    };

    const proposedUpdates = verifyReplyUpdates(
      parsed.data.replyAnalysis,
      replySource,
      params.replyId,
      params.replyLabel,
      params.existingRequirements
    );

    const replyRecord: ClientReplyRecord = {
      id: params.replyId,
      label: params.replyLabel,
      text: params.replyText,
      receivedAt: parsed.data.analysedAt,
      analysisSource: 'gemini',
      redactions: {
        emails: Math.max(maskedReply.redactions.emails, parsed.data.meta.redactions.emails),
        phones: Math.max(maskedReply.redactions.phones, parsed.data.meta.redactions.phones),
      },
      unansweredQuestionIds: parsed.data.replyAnalysis.unansweredQuestionIds,
      warnings: parsed.data.replyAnalysis.warnings,
    };

    return {
      ok: true,
      replyRecord,
      proposedUpdates,
      answeredQuestionIds: parsed.data.replyAnalysis.answeredQuestionIds,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: isAbort
        ? 'Reply analysis timed out. Your reply is preserved — retry or use the rule-based fallback.'
        : 'Unable to reach /api/analyse-reply. Use `vercel dev` locally or run the rule-based fallback.',
      canUseFallback: true,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
