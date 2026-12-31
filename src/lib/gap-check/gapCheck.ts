import { GAP_CHECKLIST_ITEMS } from '../../types/brief.js';
import type {
  GapCheckResult,
  GapChecklistCategoryId,
  GapChecklistEntry,
  RequirementCategory,
  RequirementItem,
} from '../../types/brief.js';

export const CHECKLIST_CATEGORY_MAP: Record<GapChecklistCategoryId, RequirementCategory[]> = {
  project_objective: ['objective'],
  target_users: ['target_users'],
  pages_screens: ['pages_screens'],
  features: ['feature', 'deliverable'],
  content: ['content'],
  design_expectations: ['design'],
  deadline: ['timeline'],
  budget: ['budget'],
  responsibilities: ['responsibility'],
  definition_of_done: ['completion_criteria'],
};

function getEffectiveEvidenceStatus(req: RequirementItem): string {
  if (req.evidenceStatus) {
    return req.evidenceStatus;
  }
  if (req.proofStatus === 'verified') return 'verified';
  if (req.proofStatus === 'needs_review') return 'needs_review';
  if (req.proofStatus === 'unverified') return 'invalid';
  return 'missing_evidence';
}

/**
 * Deterministic Gap Check against the fixed 10-item checklist.
 * Uses extracted requirements and their Proof Check evidence status.
 * Never allows AI output to drop any checklist category.
 */
export function runGapCheck(requirements: RequirementItem[]): GapCheckResult {
  const items: GapChecklistEntry[] = GAP_CHECKLIST_ITEMS.map((def) => {
    const allowedCategories = CHECKLIST_CATEGORY_MAP[def.id];
    const related = requirements.filter((req) => allowedCategories.includes(req.category));

    if (related.length === 0) {
      return {
        id: def.id,
        label: def.label,
        coverage: 'missing',
        summary: 'No requirement extracted for this category yet.',
      };
    }

    const allMissing = related.every((req) => req.classification === 'missing');
    if (allMissing) {
      return {
        id: def.id,
        label: def.label,
        coverage: 'missing',
        summary: related[0].reason || 'Not stated in original request.',
      };
    }

    const hasInvalid = related.some((req) => getEffectiveEvidenceStatus(req) === 'invalid');
    const hasVerifiedConfirmed = related.some(
      (req) =>
        req.classification === 'confirmed' &&
        getEffectiveEvidenceStatus(req) === 'verified' &&
        !req.isContradictory
    );
    const hasNeedsReviewOrUnclear = related.some(
      (req) =>
        req.classification === 'unclear' ||
        getEffectiveEvidenceStatus(req) === 'needs_review' ||
        Boolean(req.isContradictory)
    );
    const verifiedConfirmedCategories = new Set(
      related
        .filter(
          (req) =>
            req.classification === 'confirmed' &&
            getEffectiveEvidenceStatus(req) === 'verified' &&
            !req.isContradictory
        )
        .map((req) => req.category)
    );
    const hasMissingItem = related.some(
      (req) =>
        req.classification === 'missing' &&
        !verifiedConfirmedCategories.has(req.category)
    );

    // Only mark Covered if backed by verified Confirmed evidence with no blocking conflicts/invalid/unclear items
    if (hasVerifiedConfirmed && !hasInvalid && !hasNeedsReviewOrUnclear && !hasMissingItem) {
      return {
        id: def.id,
        label: def.label,
        coverage: 'covered',
        summary: related.find(
          (r) =>
            r.classification === 'confirmed' && getEffectiveEvidenceStatus(r) === 'verified'
        )?.description ?? related[0].description,
      };
    }

    if (hasInvalid) {
      return {
        id: def.id,
        label: def.label,
        coverage: 'partial',
        summary: 'Evidence verification failed for one or more requirements in this category.',
      };
    }

    const partialTarget =
      related.find((r) => r.classification === 'unclear') ??
      related.find((r) => getEffectiveEvidenceStatus(r) === 'needs_review') ??
      related[0];

    return {
      id: def.id,
      label: def.label,
      coverage: 'partial',
      summary: partialTarget.description,
    };
  });

  const coveredCount = items.filter((item) => item.coverage === 'covered').length;
  const partialCount = items.filter((item) => item.coverage === 'partial').length;
  const missingCount = items.filter((item) => item.coverage === 'missing').length;

  return {
    items,
    totalItems: GAP_CHECKLIST_ITEMS.length,
    coveredCount,
    partialCount,
    missingCount,
  };
}
