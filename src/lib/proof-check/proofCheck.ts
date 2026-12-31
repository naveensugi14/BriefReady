import { mapMaskedOffsetToOriginal, maskPiiWithOffsets } from '../privacy/maskPii.js';
import type {
  EvidenceStatus,
  ProofCheckResult,
  ProofStatus,
  QuoteOccurrence,
  RequirementClassification,
  RequirementItem,
  SourceDocument,
} from '../../types/brief.js';

export const DEFAULT_SOURCE_ID = 'original-request';
export const DEFAULT_SOURCE_LABEL = 'Original Client Request';

const STRONG_NEGATION_PHRASES = [
  /\bdo not need\b/i,
  /\bdon't need\b/i,
  /\bnot required\b/i,
  /\bno need for\b/i,
  /\bmust not\b/i,
  /\bshould not\b/i,
  /\bshouldn't\b/i,
  /\bwill not\b/i,
  /\bwon't\b/i,
  /\bdoes not\b/i,
  /\bdoesn't\b/i,
  /\bdid not\b/i,
  /\bdidn't\b/i,
  /\bdo not\b/i,
  /\bdon't\b/i,
  /\bexclud(?:e|ed|es|ing)\b/i,
  /\bwithout\b/i,
  /\bcannot\b/i,
  /\bcan't\b/i,
  /\bnever\b/i,
  /\bneither\b/i,
  /\bnor\b/i,
  /\bexcept\b/i,
  /\bavoid\b/i,
  /\bnot\b/i,
  /\bno\b/i,
];

const WORD_CHAR_RE = /[A-Za-z0-9]/;

export interface LocateOptions {
  enforceExactMatch?: boolean;
  enforceWordBoundaries?: boolean;
}

export interface ProofCheckOptions {
  requireExactMatch?: boolean;
  requireWordBoundaries?: boolean;
  defaultSourceId?: string;
}

export function detectNegationExpression(text: string): string | null {
  for (const pattern of STRONG_NEGATION_PHRASES) {
    const match = pattern.exec(text);
    if (match) {
      return match[0];
    }
  }
  return null;
}

export function extractEnclosingSentence(
  sourceText: string,
  startOffset: number,
  endOffset: number
): string {
  const clampStart = Math.max(0, Math.min(startOffset, sourceText.length));
  const clampEnd = Math.max(clampStart, Math.min(endOffset, sourceText.length));

  let sentStart = clampStart;
  while (sentStart > 0) {
    const ch = sourceText[sentStart - 1];
    if (ch === '\n' || ch === '\r') {
      break;
    }
    if ((ch === '.' || ch === '!' || ch === '?') && sentStart < clampStart) {
      const next = sourceText[sentStart];
      if (!next || /\s/.test(next)) {
        break;
      }
    }
    sentStart -= 1;
  }

  let sentEnd = clampEnd;
  while (sentEnd < sourceText.length) {
    const ch = sourceText[sentEnd];
    if (ch === '\n' || ch === '\r') {
      break;
    }
    if (ch === '.' || ch === '!' || ch === '?') {
      sentEnd += 1;
      break;
    }
    sentEnd += 1;
  }

  return sourceText.slice(sentStart, sentEnd).trim();
}

function respectsWordBoundaries(
  sourceText: string,
  start: number,
  end: number
): boolean {
  const firstChar = sourceText[start] ?? '';
  const lastChar = sourceText[end - 1] ?? '';

  if (start > 0 && WORD_CHAR_RE.test(firstChar) && WORD_CHAR_RE.test(sourceText[start - 1])) {
    return false;
  }
  if (
    end < sourceText.length &&
    WORD_CHAR_RE.test(lastChar) &&
    WORD_CHAR_RE.test(sourceText[end])
  ) {
    return false;
  }
  return true;
}

/**
 * Finds all non-overlapping occurrences of a quotation inside a source document.
 * By default requires exact verbatim substring matching and clean word boundaries
 * so partial/mid-word fragments are rejected cleanly.
 */
export function locateQuoteOccurrences(
  quote: string,
  sourceText: string,
  options: LocateOptions = {}
): QuoteOccurrence[] {
  const enforceExactMatch = options.enforceExactMatch ?? true;
  const enforceWordBoundaries = options.enforceWordBoundaries ?? true;
  const trimmed = quote.trim();

  if (!trimmed || !sourceText) {
    return [];
  }

  const haystack = enforceExactMatch ? sourceText : sourceText.toLowerCase();
  const needle = enforceExactMatch ? trimmed : trimmed.toLowerCase();

  const occurrences: QuoteOccurrence[] = [];
  let cursor = 0;

  while (cursor <= haystack.length - needle.length) {
    const matchIndex = haystack.indexOf(needle, cursor);
    if (matchIndex === -1) {
      break;
    }

    const endIndex = matchIndex + needle.length;
    const boundaryOk = !enforceWordBoundaries || respectsWordBoundaries(sourceText, matchIndex, endIndex);

    if (boundaryOk) {
      occurrences.push({
        occurrenceIndex: occurrences.length,
        startOffset: matchIndex,
        endOffset: endIndex,
        sentence: extractEnclosingSentence(sourceText, matchIndex, endIndex),
      });
    }

    cursor = endIndex;
  }

  return occurrences;
}

function mapEvidenceToProofStatus(evidenceStatus: EvidenceStatus): ProofStatus {
  switch (evidenceStatus) {
    case 'verified':
      return 'verified';
    case 'needs_review':
      return 'needs_review';
    case 'invalid':
      return 'unverified';
    case 'missing_evidence':
      return 'not_applicable';
  }
}

export function verifyRequirementEvidence(
  requirement: RequirementItem,
  sources: SourceDocument[],
  options: ProofCheckOptions = {}
): { item: RequirementItem; downgraded: boolean } {
  const defaultSourceId = options.defaultSourceId ?? sources[0]?.id ?? DEFAULT_SOURCE_ID;
  const requireExactMatch = options.requireExactMatch ?? true;
  const requireWordBoundaries = options.requireWordBoundaries ?? true;

  const targetSourceId = requirement.sourceId ?? defaultSourceId;
  const targetSource = sources.find((s) => s.id === targetSourceId);
  const rawQuote = typeof requirement.sourceQuote === 'string' ? requirement.sourceQuote.trim() : '';

  let classification: RequirementClassification = requirement.classification;
  let evidenceStatus: EvidenceStatus;
  let downgraded = false;
  let invalidReason: string | undefined;
  let negationWarning: string | undefined;
  let enclosingSentence: string | undefined;
  let occurrences: QuoteOccurrence[] = [];
  let sourceQuote: string | null = rawQuote.length > 0 ? rawQuote : null;
  let containsNegation = Boolean(requirement.containsNegation);

  // Case 1: Missing requirement (no quote expected)
  if (classification === 'missing') {
    if (rawQuote.length > 0) {
      return {
        item: {
          ...requirement,
          sourceQuote: null,
          sourceId: targetSourceId,
          sourceLabel: targetSource?.label ?? DEFAULT_SOURCE_LABEL,
          evidenceStatus: 'missing_evidence',
          proofStatus: 'not_applicable',
          occurrences: [],
          invalidReason: undefined,
          validationNote: 'Removed quotation attached to a Missing requirement.',
        },
        downgraded: false,
      };
    }

    return {
      item: {
        ...requirement,
        sourceQuote: null,
        sourceId: targetSourceId,
        sourceLabel: targetSource?.label ?? DEFAULT_SOURCE_LABEL,
        evidenceStatus: 'missing_evidence',
        proofStatus: 'not_applicable',
        occurrences: [],
        invalidReason: undefined,
      },
      downgraded: false,
    };
  }

  // Case 2: Confirmed / Unclear requirement with NO quotation
  if (!rawQuote) {
    evidenceStatus = 'missing_evidence';
    if (classification === 'confirmed') {
      classification = 'unclear';
      downgraded = true;
      invalidReason =
        'Confirmed requirements must include an exact supporting quotation. Downgraded to Unclear for manual review.';
    }
    return {
      item: {
        ...requirement,
        classification,
        sourceQuote: null,
        sourceId: targetSourceId,
        sourceLabel: targetSource?.label ?? DEFAULT_SOURCE_LABEL,
        evidenceStatus,
        proofStatus: downgraded ? 'unverified' : 'not_applicable',
        occurrences: [],
        invalidReason,
        validationNote: invalidReason ?? requirement.validationNote,
      },
      downgraded,
    };
  }

  // Case 3: Declared source does not exist
  if (!targetSource) {
    evidenceStatus = 'invalid';
    invalidReason = `Referenced source "${targetSourceId}" does not exist in this project.`;
    if (classification === 'confirmed') {
      classification = 'unclear';
      downgraded = true;
    }
    return {
      item: {
        ...requirement,
        classification,
        sourceQuote,
        sourceId: targetSourceId,
        sourceLabel: 'Unknown source',
        evidenceStatus,
        proofStatus: 'unverified',
        occurrences: [],
        invalidReason,
        validationNote: invalidReason,
      },
      downgraded,
    };
  }

  // Case 4: Verify exact occurrences inside the target source
  occurrences = locateQuoteOccurrences(rawQuote, targetSource.text, {
    enforceExactMatch: requireExactMatch,
    enforceWordBoundaries: requireWordBoundaries,
  });

  // If the AI quote contains PII redaction placeholders (e.g. [EMAIL_REDACTED],
  // [PHONE_REDACTED]), verify strictly against the masked version of the source
  // and map matched offsets back to the original unmasked text for highlighting.
  const hasRedactionToken = /\[(?:EMAIL|PHONE)_REDACTED\]/.test(rawQuote);
  if (occurrences.length === 0 && hasRedactionToken) {
    const { maskedText, spans } = maskPiiWithOffsets(targetSource.text);
    const maskedOccurrences = locateQuoteOccurrences(rawQuote, maskedText, {
      enforceExactMatch: requireExactMatch,
      enforceWordBoundaries: requireWordBoundaries,
    });
    if (maskedOccurrences.length > 0) {
      occurrences = maskedOccurrences.map((occ) => {
        const startOffset = mapMaskedOffsetToOriginal(occ.startOffset, spans, 'start');
        const endOffset = mapMaskedOffsetToOriginal(occ.endOffset, spans, 'end');
        return {
          occurrenceIndex: occ.occurrenceIndex,
          startOffset,
          endOffset,
          sentence: extractEnclosingSentence(targetSource.text, startOffset, endOffset),
        };
      });
    }
  }

  if (occurrences.length === 0) {
    // Check if the quotation exists in a DIFFERENT source (wrong source attribution!)
    const otherSourceMatch = sources.find(
      (s) =>
        s.id !== targetSource.id &&
        locateQuoteOccurrences(rawQuote, s.text, {
          enforceExactMatch: requireExactMatch,
          enforceWordBoundaries: requireWordBoundaries,
        }).length > 0
    );

    if (otherSourceMatch) {
      invalidReason = `Quotation was attributed to "${targetSource.label}", but appears in "${otherSourceMatch.label}" instead.`;
    } else if (
      locateQuoteOccurrences(rawQuote, targetSource.text, {
        enforceExactMatch: false,
        enforceWordBoundaries: false,
      }).length > 0
    ) {
      invalidReason =
        'Partial, altered-case, or mid-word quotation rejected. Exact verbatim wording from the source is required.';
    } else {
      invalidReason = `Quotation was not found in "${targetSource.label}". It may be invented or paraphrased.`;
    }

    evidenceStatus = 'invalid';
    if (classification === 'confirmed') {
      classification = 'unclear';
      downgraded = true;
    }

    return {
      item: {
        ...requirement,
        classification,
        sourceQuote,
        sourceId: targetSource.id,
        sourceLabel: targetSource.label,
        evidenceStatus,
        proofStatus: 'unverified',
        occurrences: [],
        invalidReason,
        validationNote: invalidReason,
      },
      downgraded,
    };
  }

  // Case 5: Quotation exists in the verified source — check ONLY the client's quote & enclosing sentences for negation.
  // Never flag negation solely from an AI-generated summary description (e.g., "No exact deadline provided").
  enclosingSentence = occurrences[0].sentence;
  const negationInQuote = detectNegationExpression(rawQuote);
  const negationInSentence = occurrences
    .map((occ) => detectNegationExpression(occ.sentence))
    .find((hit): hit is string => Boolean(hit));

  const matchedNegation = negationInQuote ?? negationInSentence;

  if (matchedNegation) {
    containsNegation = true;
    negationWarning = `Negation expression ("${matchedNegation}") detected. Quote matching alone does not confirm meaning — review the full sentence carefully.`;
    evidenceStatus = 'needs_review';
  } else {
    containsNegation = false;
    if (requirement.isContradictory) {
      evidenceStatus = 'needs_review';
    } else if (requirement.proofStatus === 'needs_review' && requirement.evidenceStatus === 'needs_review') {
      evidenceStatus = 'needs_review';
    } else {
      evidenceStatus = 'verified';
    }
  }

  return {
    item: {
      ...requirement,
      classification,
      sourceQuote,
      sourceId: targetSource.id,
      sourceLabel: targetSource.label,
      evidenceStatus,
      proofStatus: mapEvidenceToProofStatus(evidenceStatus),
      enclosingSentence,
      occurrences,
      containsNegation: containsNegation || undefined,
      negationWarning,
      invalidReason: undefined,
      validationNote:
        negationWarning ??
        (evidenceStatus === 'verified' ? undefined : requirement.validationNote),
    },
    downgraded,
  };
}

export function runProofCheck(
  requirements: RequirementItem[],
  sources: SourceDocument[],
  options: ProofCheckOptions = {}
): ProofCheckResult {
  let verifiedCount = 0;
  let invalidCount = 0;
  let missingEvidenceCount = 0;
  let needsReviewCount = 0;
  let downgradedCount = 0;
  let repeatedMatchesCount = 0;

  const checked = requirements.map((req) => {
    const { item, downgraded } = verifyRequirementEvidence(req, sources, options);
    if (downgraded) {
      downgradedCount += 1;
    }
    if ((item.occurrences?.length ?? 0) > 1) {
      repeatedMatchesCount += 1;
    }

    switch (item.evidenceStatus) {
      case 'verified':
        verifiedCount += 1;
        break;
      case 'invalid':
        invalidCount += 1;
        break;
      case 'missing_evidence':
        missingEvidenceCount += 1;
        break;
      case 'needs_review':
        needsReviewCount += 1;
        break;
    }

    return item;
  });

  return {
    requirements: checked,
    summary: {
      verifiedCount,
      invalidCount,
      missingEvidenceCount,
      needsReviewCount,
      downgradedCount,
      repeatedMatchesCount,
    },
  };
}
