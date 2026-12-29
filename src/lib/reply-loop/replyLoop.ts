import type {
  BriefRecord,
  ClarificationQuestion,
  ClientReplyRecord,
  ProposedBriefUpdate,
  ProposedChangeType,
  RequirementCategory,
  RequirementItem,
  SourceDocument,
  UpdateHistoryEntry,
} from '../../types/brief.js';
import type { RawReplyAnalysisSchema } from '../../schemas/analysis.js';
import type { z } from 'zod';
import { generateProjectBrief } from '../brief-generator/generateBrief.js';
import { recalculateReviewState } from '../gap-check/readiness.js';
import { maskPii } from '../privacy/maskPii.js';
import {
  DEFAULT_SOURCE_ID,
  DEFAULT_SOURCE_LABEL,
  detectNegationExpression,
  locateQuoteOccurrences,
} from '../proof-check/proofCheck.js';

export type RawReplyAnalysis = z.infer<typeof RawReplyAnalysisSchema>;

const DATE_PATTERN =
  /\b(?:(?:by|before|on|deadline(?:\s+is)?|delivery(?:\s+by|\s+required\s+by)?|launch(?:\s+on|\s+date\s+is)?)\s+)?(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{4})?|\d{4}-\d{2}-\d{2})\b/i;

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function buildAllSources(brief: BriefRecord): SourceDocument[] {
  const sources: SourceDocument[] = [
    {
      id: DEFAULT_SOURCE_ID,
      label: brief.isSampleData ? 'Sample Client Request' : DEFAULT_SOURCE_LABEL,
      text: brief.originalRequest,
    },
  ];
  for (const reply of brief.clientReplies ?? []) {
    sources.push({
      id: reply.id,
      label: reply.label,
      text: reply.text,
    });
  }
  return sources;
}

/**
 * Verifies every proposed update strictly against the specific Client Reply source.
 * NEVER falls back to validating a reply quote against the Original Request.
 */
export function verifyReplyUpdates(
  rawAnalysis: RawReplyAnalysis,
  replySource: SourceDocument,
  replyId: string,
  replyLabel: string,
  existingRequirements: RequirementItem[]
): ProposedBriefUpdate[] {
  const now = new Date().toISOString();

  return rawAnalysis.updates.map((raw, index) => {
    const trimmedQuote = raw.sourceQuote?.trim() ?? '';
    const existingTarget = raw.targetRequirementId
      ? existingRequirements.find((r) => r.id === raw.targetRequirementId)
      : existingRequirements.find(
          (r) => r.category === raw.category && r.classification !== 'missing'
        );

    let evidenceStatus: ProposedBriefUpdate['evidenceStatus'] = 'missing_evidence';
    let invalidReason: string | undefined;
    let proposedClassification = raw.proposedClassification;
    let containsNegation = Boolean(raw.containsNegation);

    if (!trimmedQuote) {
      evidenceStatus = 'missing_evidence';
      if (proposedClassification === 'confirmed') {
        proposedClassification = 'unclear';
        invalidReason = 'No verbatim quotation found in the client reply.';
      }
    } else {
      // Strictly validate ONLY against the Client Reply source text!
      const matches = locateQuoteOccurrences(trimmedQuote, replySource.text, {
        enforceExactMatch: true,
        enforceWordBoundaries: true,
      });

      if (matches.length === 0) {
        evidenceStatus = 'invalid';
        invalidReason = `Quotation was not found verbatim in ${replyLabel}. Client reply quotes cannot be verified against the original request alone.`;
        if (proposedClassification === 'confirmed') {
          proposedClassification = 'unclear';
        }
      } else {
        const negHit =
          detectNegationExpression(trimmedQuote) ??
          detectNegationExpression(matches[0].sentence) ??
          detectNegationExpression(raw.newValue);
        if (negHit) {
          containsNegation = true;
          evidenceStatus = 'needs_review';
        } else {
          evidenceStatus = 'verified';
        }
      }
    }

    // Detect contradiction when timeline dates or explicit existing values conflict
    let changeType: ProposedChangeType = raw.changeType;
    const prevValue = raw.previousValue ?? existingTarget?.description ?? null;

    if (
      prevValue &&
      raw.category === 'timeline' &&
      changeType !== 'contradiction'
    ) {
      const prevDate = DATE_PATTERN.exec(prevValue)?.[0]?.toLowerCase();
      const newDate = DATE_PATTERN.exec(raw.newValue)?.[0]?.toLowerCase();
      if (prevDate && newDate && prevDate !== newDate) {
        changeType = 'contradiction';
      }
    }

    if (changeType === 'contradiction' && evidenceStatus === 'verified') {
      evidenceStatus = 'needs_review';
    }

    return {
      id: `upd-${replyId}-${index + 1}`,
      replyId,
      replyLabel,
      createdAt: now,
      status: 'pending',
      changeType,
      targetRequirementId: raw.targetRequirementId ?? existingTarget?.id,
      category: raw.category,
      previousValue: prevValue,
      newValue: raw.newValue,
      proposedClassification,
      sourceId: replySource.id,
      sourceLabel: replyLabel,
      sourceType: 'client_reply',
      sourceQuote: trimmedQuote || null,
      evidenceStatus,
      whatChanged: raw.whatChanged,
      invalidReason,
      containsNegation: containsNegation || undefined,
      questionId: raw.questionId ?? undefined,
    };
  });
}

interface FallbackReplyRule {
  category: RequirementCategory;
  pattern: RegExp;
  label: string;
  findQuestionCategory?: RequirementCategory;
}

const FALLBACK_REPLY_RULES: FallbackReplyRule[] = [
  {
    category: 'timeline',
    pattern: new RegExp(
      `\\b(deadline|deliver(?:y|ed)?|launch|go[- ]live|due|actually.*\\d|by\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\\d{1,2}\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\\d{4}-\\d{2}-\\d{2})\\b`,
      'i'
    ),
    label: 'Timeline / deadline',
  },
  {
    category: 'budget',
    pattern: /(\$|£|€|₹|\busd\b|\bgbp\b|\beur\b|\binr\b|\bbudget\b|\bfee\b|\bcost\b)/i,
    label: 'Budget',
  },
  {
    category: 'content',
    pattern: /\b(copy|content|photos?|images?|bios?|brand assets?|logo|text)\b/i,
    label: 'Content',
  },
  {
    category: 'completion_criteria',
    pattern: /\b(done when|sign[- ]?off|accept(?:ance)?|uat|complete when|ready when|criteria)\b/i,
    label: 'Definition of done',
  },
  {
    category: 'feature',
    pattern: /\b(booking|calendly|cliniko|stripe|payment|login|account|form|dashboard|email|cms|integration)\b/i,
    label: 'Features',
  },
  {
    category: 'deliverable',
    pattern: /\b(deliverable|include|add\s+a|remove|drop|pages?|screens?)\b/i,
    label: 'Deliverables',
  },
  {
    category: 'responsibility',
    pattern: /\b(we(?:'ll| will) (?:handle|provide|supply|manage|own)|hosting|domain|maintenance)\b/i,
    label: 'Responsibilities',
  },
  {
    category: 'design',
    pattern: /\b(reference|palette|font|colou?rs?|style|figma|theme|brand guide)\b/i,
    label: 'Design expectations',
  },
];

/**
 * Deterministic rule-based fallback for extracting proposed updates from a client
 * reply when Gemini API is unavailable. Never silently overwrites existing items.
 */
export function buildRuleBasedReplyFallback(params: {
  replyText: string;
  replyId: string;
  replyLabel: string;
  existingRequirements: RequirementItem[];
  openQuestions: ClarificationQuestion[];
  failureReason?: string;
}): {
  replyRecord: ClientReplyRecord;
  proposedUpdates: ProposedBriefUpdate[];
} {
  const { replyText, replyId, replyLabel, existingRequirements, openQuestions, failureReason } =
    params;
  const { redactions } = maskPii(replyText);
  const sentences = splitSentences(replyText);
  const now = new Date().toISOString();
  const proposedUpdates: ProposedBriefUpdate[] = [];
  const answeredIds = new Set<string>();

  for (const rule of FALLBACK_REPLY_RULES) {
    const matchedSentence = sentences.find((s) => rule.pattern.test(s));
    if (!matchedSentence) continue;

    const existing = existingRequirements.find((r) => r.category === rule.category);
    const prevValue =
      existing && existing.classification !== 'missing'
        ? existing.description
        : existing?.classification === 'missing'
          ? 'Missing (not previously stated)'
          : null;

    let changeType: ProposedChangeType = existing
      ? existing.classification === 'missing'
        ? 'new'
        : 'updated'
      : 'new';

    // Detect explicit changed deadline / contradictory phrasing
    const prevDate = prevValue ? DATE_PATTERN.exec(prevValue)?.[0]?.toLowerCase() : null;
    const newDate = DATE_PATTERN.exec(matchedSentence)?.[0]?.toLowerCase() ?? null;
    const hasOverrideWord = /\b(actually|instead|changed|moved|pushed|no longer|correction|sorry)\b/i.test(
      matchedSentence
    );

    if (
      (prevDate && newDate && prevDate !== newDate) ||
      (existing && existing.classification !== 'missing' && hasOverrideWord)
    ) {
      changeType = 'contradiction';
    }

    const linkedQuestion = openQuestions.find(
      (q) => q.status !== 'answered' && q.relatedCategory === rule.category
    );
    if (linkedQuestion) {
      answeredIds.add(linkedQuestion.id);
    }

    const hasNegation = Boolean(detectNegationExpression(matchedSentence));

    proposedUpdates.push({
      id: `upd-${replyId}-fb-${proposedUpdates.length + 1}`,
      replyId,
      replyLabel,
      createdAt: now,
      status: 'pending',
      changeType,
      targetRequirementId: existing?.id,
      category: rule.category,
      previousValue: prevValue,
      newValue: matchedSentence,
      proposedClassification: changeType === 'contradiction' || hasNegation ? 'unclear' : 'confirmed',
      sourceId: replyId,
      sourceLabel: replyLabel,
      sourceType: 'client_reply',
      sourceQuote: matchedSentence,
      evidenceStatus: 'needs_review',
      whatChanged:
        changeType === 'contradiction'
          ? `${rule.label} conflicts with or replaces a previous statement — review before accepting.`
          : changeType === 'updated'
            ? `Updates existing ${rule.label.toLowerCase()} information.`
            : `Provides previously missing ${rule.label.toLowerCase()} information.`,
      containsNegation: hasNegation || undefined,
      questionId: linkedQuestion?.id,
    });
  }

  const unansweredQuestionIds = openQuestions
    .filter((q) => q.status !== 'answered' && !answeredIds.has(q.id))
    .map((q) => q.id);

  const warnings: string[] = [
    'Rule-based reply fallback was used because Gemini AI was unavailable. All proposed updates require manual review before accepting.',
  ];
  if (failureReason) {
    warnings.unshift(`AI service notice: ${failureReason}`);
  }
  if (proposedUpdates.length === 0) {
    warnings.push(
      'No structured deadline, budget, scope, or content updates matched keyword rules. Add or edit requirements manually if needed.'
    );
  }

  return {
    replyRecord: {
      id: replyId,
      label: replyLabel,
      text: replyText,
      receivedAt: now,
      analysisSource: 'fallback',
      redactions,
      unansweredQuestionIds,
      warnings,
    },
    proposedUpdates,
  };
}

export function acceptProposedUpdate(
  brief: BriefRecord,
  updateId: string
): BriefRecord {
  const target = (brief.proposedUpdates ?? []).find((u) => u.id === updateId);
  if (!target || target.status !== 'pending') {
    return brief;
  }

  const now = new Date().toISOString();
  const sources = buildAllSources(brief);
  const existingIdx = target.targetRequirementId
    ? brief.requirements.findIndex((r) => r.id === target.targetRequirementId)
    : -1;

  const updatedReq: RequirementItem = {
    id:
      existingIdx >= 0
        ? brief.requirements[existingIdx].id
        : `req-reply-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    description: target.newValue,
    classification:
      target.evidenceStatus === 'invalid' || target.evidenceStatus === 'missing_evidence'
        ? 'unclear'
        : target.changeType === 'contradiction'
          ? 'confirmed'
          : target.proposedClassification,
    sourceQuote: target.sourceQuote,
    reason: `Accepted from ${target.replyLabel}: ${target.whatChanged}`,
    category: target.category,
    proofStatus: target.evidenceStatus === 'invalid' ? 'unverified' : 'verified',
    origin: 'client_reply',
    sourceId: target.sourceId,
    sourceLabel: target.sourceLabel,
    sourceType: 'client_reply',
    updatedAt: now,
    containsNegation: target.containsNegation,
    isContradictory: false,
  };

  const nextRequirements =
    existingIdx >= 0
      ? brief.requirements.map((r, i) => (i === existingIdx ? updatedReq : r))
      : [...brief.requirements, updatedReq];

  // Re-run Proof Check, Gap Check, and Start Readiness across ALL sources (Original + Replies!)
  const recalculated = recalculateReviewState(nextRequirements, sources);
  const checked = recalculated.proofCheck.requirements;

  const nextUpdates: ProposedBriefUpdate[] = (brief.proposedUpdates ?? []).map((u) =>
    u.id === updateId ? { ...u, status: 'accepted', decidedAt: now } : u
  );

  const nextQuestions: ClarificationQuestion[] = brief.clarificationQuestions.map((q) => {
    if (
      (target.questionId && q.id === target.questionId) ||
      (!target.questionId && q.status !== 'answered' && q.relatedCategory === target.category)
    ) {
      return {
        ...q,
        status: 'answered',
        answerSummary: target.newValue,
        answeredSourceLabel: target.replyLabel,
        answeredAt: now,
      };
    }
    return q;
  });

  const historyEntry: UpdateHistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: now,
    action: 'update_accepted',
    replyLabel: target.replyLabel,
    category: target.category,
    previousValue: target.previousValue,
    newValue: target.newValue,
    sourceQuote: target.sourceQuote,
    summary: `Accepted update from ${target.replyLabel}: ${target.whatChanged}`,
  };

  const nextDoc = brief.hasManualEdits
    ? brief.document
    : generateProjectBrief(brief.title, checked, brief.document.summary);

  return {
    ...brief,
    requirements: checked,
    checklist: recalculated.gapCheck.items,
    readinessStatus: recalculated.readiness.status,
    confirmedCount: checked.filter((r) => r.classification === 'confirmed').length,
    unclearCount: checked.filter((r) => r.classification === 'unclear').length,
    missingCount: checked.filter((r) => r.classification === 'missing').length,
    clarificationQuestions: nextQuestions,
    proposedUpdates: nextUpdates,
    updateHistory: [historyEntry, ...(brief.updateHistory ?? [])],
    document: nextDoc,
    updatedAt: 'Updated from client reply',
  };
}

export function rejectProposedUpdate(
  brief: BriefRecord,
  updateId: string
): BriefRecord {
  const target = (brief.proposedUpdates ?? []).find((u) => u.id === updateId);
  if (!target || target.status !== 'pending') {
    return brief;
  }

  const now = new Date().toISOString();
  const nextUpdates: ProposedBriefUpdate[] = (brief.proposedUpdates ?? []).map((u) =>
    u.id === updateId ? { ...u, status: 'rejected', decidedAt: now } : u
  );

  const historyEntry: UpdateHistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: now,
    action: 'update_rejected',
    replyLabel: target.replyLabel,
    category: target.category,
    previousValue: target.previousValue,
    newValue: target.newValue,
    sourceQuote: target.sourceQuote,
    summary: `Rejected proposed update from ${target.replyLabel}; previous value preserved.`,
  };

  return {
    ...brief,
    proposedUpdates: nextUpdates,
    updateHistory: [historyEntry, ...(brief.updateHistory ?? [])],
    updatedAt: 'Review updated',
  };
}
