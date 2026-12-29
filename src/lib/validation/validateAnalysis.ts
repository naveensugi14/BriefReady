import {
  RawAiAnalysisSchema,
  type ValidatedAnalysisPayload,
} from '../../schemas/analysis.js';
import type { ProofStatus, RequirementClassification, RequirementItem } from '../../types/brief.js';

const NEGATION_PATTERN =
  /\b(?:not|no|never|none|neither|nor|without|exclude|excluded|excluding|except|avoid|don't|do not|doesn't|does not|didn't|did not|won't|will not|can't|cannot|shouldn't|should not)\b/i;

function normalizeForQuoteMatch(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

export function quoteExistsInSource(quote: string, sourceText: string): boolean {
  const trimmedQuote = quote.trim();
  if (!trimmedQuote) {
    return false;
  }

  // Exact match first
  if (sourceText.includes(trimmedQuote)) {
    return true;
  }

  // Normalized whitespace & typographic punctuation match (still strictly preserves wording)
  const normalizedQuote = normalizeForQuoteMatch(trimmedQuote);
  const normalizedSource = normalizeForQuoteMatch(sourceText);

  if (!normalizedQuote) {
    return false;
  }

  return normalizedSource.toLowerCase().includes(normalizedQuote.toLowerCase());
}

export function detectNegation(text: string): boolean {
  return NEGATION_PATTERN.test(text);
}

export interface ValidationOutcome {
  valid: true;
  analysis: ValidatedAnalysisPayload;
  rejectedQuotesCount: number;
  negationFlaggedCount: number;
  contradictionCount: number;
}

export interface ValidationFailure {
  valid: false;
  error: string;
}

export type ValidationResult = ValidationOutcome | ValidationFailure;

export function validateAiAnalysis(
  rawPayload: unknown,
  sourceText: string
): ValidationResult {
  const parsed = RawAiAnalysisSchema.safeParse(rawPayload);

  if (!parsed.success) {
    const issueSummary = parsed.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');
    return {
      valid: false,
      error: `AI response did not match the required analysis schema (${issueSummary}).`,
    };
  }

  const data = parsed.data;
  const warnings: string[] = [...data.warnings];
  let rejectedQuotesCount = 0;
  let negationFlaggedCount = 0;
  let contradictionCount = 0;

  const validatedRequirements: RequirementItem[] = data.requirements.map((item, index) => {
    const id = item.id?.trim() || `req-${index + 1}`;
    const rawQuote = typeof item.sourceQuote === 'string' ? item.sourceQuote.trim() : null;
    const hasNegation = Boolean(
      item.containsNegation ||
        detectNegation(item.description) ||
        (rawQuote ? detectNegation(rawQuote) : false)
    );
    const isContradictory = Boolean(item.isContradictory);

    if (isContradictory) {
      contradictionCount += 1;
    }

    let classification: RequirementClassification = item.classification;
    let sourceQuote: string | null = rawQuote && rawQuote.length > 0 ? rawQuote : null;
    let proofStatus: ProofStatus = 'not_applicable';
    let validationNote: string | undefined;

    if (classification === 'missing') {
      if (sourceQuote !== null) {
        validationNote = 'Removed quote attached to a Missing requirement.';
      }
      sourceQuote = null;
      proofStatus = 'not_applicable';
    } else if (classification === 'confirmed') {
      if (!sourceQuote) {
        classification = 'unclear';
        proofStatus = 'unverified';
        rejectedQuotesCount += 1;
        validationNote =
          'Downgraded from Confirmed to Unclear: no supporting quotation was provided.';
        warnings.push(
          `Requirement "${item.description}" was downgraded from Confirmed because it lacked a supporting quotation.`
        );
      } else if (!quoteExistsInSource(sourceQuote, sourceText)) {
        classification = 'unclear';
        proofStatus = 'unverified';
        rejectedQuotesCount += 1;
        validationNote =
          'Downgraded from Confirmed to Unclear: supporting quotation was not found in the original request.';
        warnings.push(
          `Rejected unsupported quotation for "${item.description}" and downgraded it from Confirmed to Unclear.`
        );
        sourceQuote = null;
      } else if (hasNegation) {
        proofStatus = 'needs_review';
        negationFlaggedCount += 1;
        validationNote =
          'Negation detected in quotation or description. Verify manually that intent and exclusions are interpreted accurately.';
      } else {
        proofStatus = 'verified';
      }
    } else {
      // classification === 'unclear'
      if (!sourceQuote) {
        proofStatus = 'unverified';
      } else if (!quoteExistsInSource(sourceQuote, sourceText)) {
        rejectedQuotesCount += 1;
        proofStatus = 'unverified';
        validationNote =
          'Supporting quotation was rejected because it does not match the original request.';
        warnings.push(
          `Rejected unmatched quotation attached to Unclear requirement "${item.description}".`
        );
        sourceQuote = null;
      } else if (hasNegation) {
        proofStatus = 'needs_review';
        negationFlaggedCount += 1;
        validationNote =
          'Negation detected — review carefully so exclusions are not misread as included scope.';
      } else {
        proofStatus = 'verified';
      }
    }

    if (isContradictory) {
      const note = 'Potential contradiction detected with another statement in the request.';
      validationNote = validationNote ? `${validationNote} ${note}` : note;
    }

    return {
      id,
      description: item.description,
      classification,
      sourceQuote,
      reason: item.reason,
      category: item.category,
      proofStatus,
      containsNegation: hasNegation || undefined,
      isContradictory: isContradictory || undefined,
      validationNote,
    };
  });

  // Also reject any vague term whose quote does not exist in source text
  const validatedVagueTerms = data.vagueTerms.filter((entry) => {
    const ok = quoteExistsInSource(entry.quote, sourceText);
    if (!ok) {
      rejectedQuotesCount += 1;
    }
    return ok;
  });

  if (negationFlaggedCount > 0) {
    warnings.push(
      `${negationFlaggedCount} requirement${negationFlaggedCount === 1 ? '' : 's'} contain negation words. Matching a quote does not prove correct interpretation — please review carefully.`
    );
  }

  if (contradictionCount > 0) {
    warnings.push(
      `${contradictionCount} potential contradiction${contradictionCount === 1 ? '' : 's'} were flagged. Confirm the client's final decision before locking scope.`
    );
  }

  return {
    valid: true,
    analysis: {
      projectTitle: data.projectTitle,
      summary: data.summary,
      requirements: validatedRequirements,
      vagueTerms: validatedVagueTerms,
      warnings: Array.from(new Set(warnings)),
    },
    rejectedQuotesCount,
    negationFlaggedCount,
    contradictionCount,
  };
}
