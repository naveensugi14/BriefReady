import type {
  BriefConsistencyReport,
  BriefDocumentSection,
  RequirementCategory,
  RequirementClassification,
  RequirementItem,
  SourceDocument,
} from '../../types/brief.js';
import {
  DEFAULT_SOURCE_ID,
  DEFAULT_SOURCE_LABEL,
  verifyRequirementEvidence,
} from '../proof-check/proofCheck.js';

const TBC = 'To be confirmed';

export interface RequirementDraftInput {
  description: string;
  category: RequirementCategory;
  classification: RequirementClassification;
  sourceQuote: string | null;
  reason?: string;
  userNote?: string;
}

export interface RequirementUpdateOutcome {
  item: RequirementItem;
  blockedConfirmation: boolean;
  feedback?: string;
}

/**
 * Validates edits to an existing requirement or creation of a manual requirement.
 * Enforces:
 * - Manually added requirements CANNOT start as Confirmed without verified source evidence.
 * - Changing a requirement to Confirmed triggers deterministic Proof Check.
 * - Unsupported/invalid/missing evidence prevents confirmation and keeps classification Unclear.
 */
export function applyRequirementUpdate(
  existing: RequirementItem | null,
  draft: RequirementDraftInput,
  sources: SourceDocument[],
  options: { isManualCreate?: boolean } = {}
): RequirementUpdateOutcome {
  const isManual = options.isManualCreate || existing?.origin === 'manual';
  const trimmedQuote = draft.sourceQuote?.trim() ? draft.sourceQuote.trim() : null;

  const base: RequirementItem = {
    id: existing?.id ?? `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    description: draft.description.trim(),
    category: draft.category,
    classification: draft.classification,
    sourceQuote: draft.classification === 'missing' ? null : trimmedQuote,
    reason:
      draft.reason?.trim() ||
      existing?.reason ||
      (isManual ? 'Added manually during requirement review.' : 'Updated during review.'),
    proofStatus: existing?.proofStatus ?? 'not_applicable',
    origin: isManual ? 'manual' : existing?.origin ?? 'ai',
    userNote: draft.userNote?.trim() || undefined,
    sourceId: existing?.sourceId ?? sources[0]?.id ?? DEFAULT_SOURCE_ID,
    sourceLabel: existing?.sourceLabel ?? sources[0]?.label ?? DEFAULT_SOURCE_LABEL,
    containsNegation: existing?.containsNegation,
    isContradictory: existing?.isContradictory,
  };

  // Manual creation rule: NEVER auto-confirm a manually added requirement.
  if (options.isManualCreate && draft.classification === 'confirmed') {
    const forced = verifyRequirementEvidence(
      { ...base, classification: 'unclear' },
      sources
    );
    return {
      item: forced.item,
      blockedConfirmation: true,
      feedback:
        'Manually added requirements cannot automatically start as Confirmed. Saved as Unclear for review — edit it after verifying exact source evidence.',
    };
  }

  // Run deterministic Proof Check when classifying as Confirmed or editing evidence
  const verified = verifyRequirementEvidence(base, sources);
  if (draft.classification === 'confirmed' && verified.downgraded) {
    return {
      item: verified.item,
      blockedConfirmation: true,
      feedback:
        verified.item.invalidReason ??
        'Cannot mark Confirmed without a verified quotation from the original request. Kept as Unclear.',
    };
  }

  return {
    item: verified.item,
    blockedConfirmation: false,
  };
}

function formatSingleCategoryField(
  requirements: RequirementItem[],
  categories: RequirementCategory[],
  emptyFallback: string
): string {
  const matched = requirements.filter((r) => categories.includes(r.category));
  if (matched.length === 0) {
    return emptyFallback;
  }

  const confirmedVerified = matched.filter(
    (r) =>
      r.classification === 'confirmed' &&
      (r.evidenceStatus === 'verified' || r.proofStatus === 'verified')
  );
  if (confirmedVerified.length > 0) {
    const unclearNotes = matched.filter((r) => r.classification === 'unclear');
    const main = confirmedVerified.map((r) => r.description).join(' ');
    if (unclearNotes.length > 0) {
      return `${main} (${TBC}: ${unclearNotes.map((u) => u.description).join('; ')})`;
    }
    return main;
  }

  const unclear = matched.filter((r) => r.classification === 'unclear');
  if (unclear.length > 0) {
    return `${TBC} — ${unclear.map((r) => r.description).join('; ')}`;
  }

  return `${TBC} — not stated in original request.`;
}

function isConfirmedAndVerified(req: RequirementItem): boolean {
  if (req.classification !== 'confirmed') {
    return false;
  }
  const effective = req.evidenceStatus ?? (req.proofStatus === 'verified' ? 'verified' : 'invalid');
  return effective === 'verified';
}

export function generateProjectBrief(
  title: string,
  requirements: RequirementItem[],
  existingSummary?: string
): BriefDocumentSection {
  const confirmedVerified = requirements.filter(isConfirmedAndVerified);
  const unclear = requirements.filter((r) => r.classification === 'unclear');
  const missing = requirements.filter((r) => r.classification === 'missing');
  const unverifiedConfirmed = requirements.filter(
    (r) => r.classification === 'confirmed' && !isConfirmedAndVerified(r)
  );

  const objective = formatSingleCategoryField(
    requirements,
    ['objective'],
    `${TBC} — project objective has not been confirmed.`
  );

  const targetUsers = formatSingleCategoryField(
    requirements,
    ['target_users'],
    `${TBC} — target users have not been specified.`
  );

  const confirmedScope = confirmedVerified
    .filter((r) =>
      ['objective', 'target_users', 'pages_screens', 'feature', 'other'].includes(r.category)
    )
    .map((r) => r.description);

  const deliverables = [
    ...confirmedVerified
      .filter((r) => ['deliverable', 'pages_screens', 'feature'].includes(r.category))
      .map((r) => r.description),
    ...unclear
      .filter((r) => ['deliverable', 'pages_screens', 'feature'].includes(r.category))
      .map((r) => `${r.description} (${TBC})`),
  ];

  const designExpectations = formatSingleCategoryField(
    requirements,
    ['design'],
    `${TBC} — design expectations have not been confirmed.`
  );

  const constraints = requirements
    .filter((r) => ['constraint', 'content'].includes(r.category))
    .map((r) =>
      isConfirmedAndVerified(r)
        ? r.description
        : `${r.description} — ${TBC}`
    );

  const budget = formatSingleCategoryField(
    requirements,
    ['budget'],
    `${TBC} — budget range not stated in original request.`
  );

  const responsibilities = requirements
    .filter((r) => r.category === 'responsibility')
    .map((r) =>
      isConfirmedAndVerified(r)
        ? r.description
        : `${r.description} — ${TBC}`
    );

  const timeline = formatSingleCategoryField(
    requirements,
    ['timeline'],
    `${TBC} — target launch date not stated in original request.`
  );

  const definitionOfDone = formatSingleCategoryField(
    requirements,
    ['completion_criteria'],
    `${TBC} — acceptance criteria and sign-off definition are not agreed yet.`
  );

  const acceptanceConditions = confirmedVerified
    .filter((r) => r.category === 'completion_criteria')
    .map((r) => r.description);

  const unresolvedDecisions = [
    ...unverifiedConfirmed.map((r) => `[Review evidence] ${r.description}`),
    ...unclear.map((r) =>
      r.isContradictory
        ? `[Contradiction] ${r.description}`
        : `[Unclear] ${r.description}`
    ),
    ...missing.map((r) => `[Missing] ${r.description}`),
  ];

  const summary =
    existingSummary?.trim() ||
    (confirmedScope.length > 0
      ? `Draft specification covering ${confirmedVerified.length} verified confirmed requirement${confirmedVerified.length === 1 ? '' : 's'} and ${unresolvedDecisions.length} unresolved item${unresolvedDecisions.length === 1 ? '' : 's'}.`
      : `${TBC} — no verified confirmed scope items yet. Resolve unclear and missing items before kicking off.`);

  return {
    title: title.trim() || 'Untitled Project Brief',
    objective,
    targetUsers,
    summary,
    confirmedScope:
      confirmedScope.length > 0
        ? confirmedScope
        : [`${TBC} — no verified confirmed scope items yet.`],
    deliverables:
      deliverables.length > 0
        ? deliverables
        : [`${TBC} — deliverables have not been finalised.`],
    designExpectations,
    constraints:
      constraints.length > 0
        ? constraints
        : [`${TBC} — no technical or content constraints confirmed yet.`],
    budget,
    responsibilities:
      responsibilities.length > 0
        ? responsibilities
        : [`${TBC} — client and team responsibilities have not been assigned.`],
    timeline,
    definitionOfDone,
    acceptanceConditions:
      acceptanceConditions.length > 0
        ? acceptanceConditions
        : [`${TBC} — define testable acceptance checks before starting work.`],
    unresolvedDecisions:
      unresolvedDecisions.length > 0
        ? unresolvedDecisions
        : ['No unresolved decisions remaining.'],
  };
}

export function checkBriefConsistency(
  doc: BriefDocumentSection,
  requirements: RequirementItem[]
): BriefConsistencyReport {
  const issues: string[] = [];
  const contradictionItems: string[] = [];

  const confirmedVerifiedTexts = new Set(
    requirements.filter(isConfirmedAndVerified).map((r) => r.description.toLowerCase())
  );

  // 1. Check for unverified Confirmed requirements
  const unverifiedConfirmed = requirements.filter(
    (r) => r.classification === 'confirmed' && !isConfirmedAndVerified(r)
  );
  if (unverifiedConfirmed.length > 0) {
    issues.push(
      `${unverifiedConfirmed.length} requirement(s) are marked Confirmed without verified evidence.`
    );
  }

  // 2. Ensure unclear requirements did not leak verbatim into Confirmed Scope
  const unclearItems = requirements.filter((r) => r.classification === 'unclear');
  for (const item of unclearItems) {
    const desc = item.description.toLowerCase();
    const leaked = doc.confirmedScope.some(
      (line) =>
        line.toLowerCase() === desc && !confirmedVerifiedTexts.has(desc)
    );
    if (leaked) {
      issues.push(
        `Unclear requirement "${item.description}" appears inside Confirmed Scope.`
      );
    }
  }

  // 3. Ensure contradictions remain surfaced visibly
  for (const item of requirements) {
    if (item.isContradictory) {
      contradictionItems.push(item.description);
    }
  }
  if (contradictionItems.length > 0) {
    issues.push(
      `${contradictionItems.length} contradictory requirement(s) require explicit client confirmation.`
    );
  }

  // 4. Warn if missing items exist but unresolved decisions is empty
  const missingItems = requirements.filter((r) => r.classification === 'missing');
  const unresolvedEmpty =
    doc.unresolvedDecisions.length === 0 ||
    doc.unresolvedDecisions.every((d) => /^no unresolved/i.test(d.trim()));
  if (missingItems.length > 0 && unresolvedEmpty) {
    issues.push(
      `${missingItems.length} missing requirement(s) are not listed under Unresolved Decisions.`
    );
  }

  return {
    isConsistent: issues.length === 0,
    issues,
    contradictionItems,
    unverifiedConfirmedCount: unverifiedConfirmed.length,
  };
}
