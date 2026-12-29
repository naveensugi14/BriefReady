import type {
  BriefReadinessStatus,
  GapCheckResult,
  ProofCheckResult,
  ReadinessBlocker,
  ReadinessSummary,
  RequirementItem,
  SourceDocument,
} from '../../types/brief.js';
import { runProofCheck } from '../proof-check/proofCheck.js';
import { runGapCheck } from './gapCheck.js';

export function calculateStartReadiness(
  gapCheck: GapCheckResult,
  requirements: RequirementItem[]
): ReadinessSummary {
  const byId = new Map(gapCheck.items.map((item) => [item.id, item]));
  const blockers: ReadinessBlocker[] = [];

  // Blocker 1: Unclear project scope (objective, pages/screens, or features)
  const scopeItems = ['project_objective', 'pages_screens', 'features']
    .map((id) => byId.get(id as 'project_objective' | 'pages_screens' | 'features'))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const incompleteScope = scopeItems.filter((item) => item.coverage !== 'covered');
  if (incompleteScope.length > 0) {
    blockers.push({
      id: 'unclear_scope',
      label: 'Unclear project scope',
      detail: `Incomplete or unverified scope areas: ${incompleteScope.map((i) => i.label).join(', ')}.`,
      severity: 'critical',
    });
  }

  // Blocker 2: Missing deadline
  const deadline = byId.get('deadline');
  if (!deadline || deadline.coverage !== 'covered') {
    blockers.push({
      id: 'missing_deadline',
      label: 'Missing deadline',
      detail:
        deadline?.coverage === 'partial'
          ? 'Timeline is mentioned vaguely or needs verified confirmation.'
          : 'No target launch date or milestone deadline is confirmed.',
      severity: 'critical',
    });
  }

  // Blocker 3: Missing content requirements
  const content = byId.get('content');
  if (!content || content.coverage !== 'covered') {
    blockers.push({
      id: 'missing_content',
      label: 'Missing content requirements',
      detail:
        content?.coverage === 'partial'
          ? 'Content ownership or required assets are only partially defined.'
          : 'Copywriting, media assets, and content supply responsibilities are missing.',
      severity: 'critical',
    });
  }

  // Blocker 4: Undefined completion criteria (definition of done)
  const done = byId.get('definition_of_done');
  if (!done || done.coverage !== 'covered') {
    blockers.push({
      id: 'undefined_done',
      label: 'Undefined completion criteria',
      detail:
        done?.coverage === 'partial'
          ? 'Definition of done requires clearer sign-off criteria.'
          : 'No agreed definition of done or launch acceptance checklist exists.',
      severity: 'critical',
    });
  }

  // Additional blocker: Invalid evidence requiring review
  const invalidReqs = requirements.filter(
    (req) => req.evidenceStatus === 'invalid' || req.proofStatus === 'unverified'
  );
  if (invalidReqs.length > 0) {
    blockers.push({
      id: 'invalid_evidence',
      label: 'Invalid evidence requires review',
      detail: `${invalidReqs.length} requirement${invalidReqs.length === 1 ? '' : 's'} failed quotation verification and cannot be treated as confirmed.`,
      severity: 'critical',
    });
  }

  const hasUnclearOrReview = requirements.some(
    (req) => req.classification === 'unclear' || req.evidenceStatus === 'needs_review'
  );

  let status: BriefReadinessStatus;
  if (blockers.length === 0 && !hasUnclearOrReview && gapCheck.missingCount === 0) {
    status = 'ready';
  } else if (gapCheck.coveredCount === 0 && gapCheck.partialCount <= 2) {
    status = 'draft';
  } else {
    status = 'needs_clarification';
  }

  return {
    status,
    isReady: blockers.length === 0 && !hasUnclearOrReview,
    blockers,
    criticalBlockersCount: blockers.filter((b) => b.severity === 'critical').length,
    totalChecklistItems: gapCheck.totalItems,
    coveredCount: gapCheck.coveredCount,
    partialCount: gapCheck.partialCount,
    missingCount: gapCheck.missingCount,
  };
}

export interface FullReviewState {
  proofCheck: ProofCheckResult;
  gapCheck: GapCheckResult;
  readiness: ReadinessSummary;
}

/**
 * Single deterministic recalculation pipeline whenever requirements are loaded,
 * edited, or resolved.
 */
export function recalculateReviewState(
  requirements: RequirementItem[],
  sources: SourceDocument[]
): FullReviewState {
  const proofCheck = runProofCheck(requirements, sources);
  const gapCheck = runGapCheck(proofCheck.requirements);
  const readiness = calculateStartReadiness(gapCheck, proofCheck.requirements);

  return {
    proofCheck,
    gapCheck,
    readiness,
  };
}
