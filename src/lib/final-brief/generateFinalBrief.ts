import {
  REQUIREMENT_CATEGORY_LABELS,
  type BriefRecord,
  type FinalBriefCompletionReport,
  type FinalBriefCompletionWarning,
  type FinalBriefContradictionRow,
  type FinalBriefDocument,
  type FinalBriefSection,
  type FinalBriefTableRow,
  type RequirementCategory,
  type RequirementItem,
} from '../../types/brief.js';

export const NOT_SPECIFIED = 'Not specified';

const MANDATORY_SECTION_IDS = new Set([
  'executive-summary',
  'project-objectives',
  'scope-of-work',
  'functional-requirements',
  'timeline-milestones',
  'deliverables',
  'success-criteria',
]);

function isConfirmedRequirement(req: RequirementItem): boolean {
  if (req.classification !== 'confirmed') return false;
  if (req.evidenceStatus) {
    return req.evidenceStatus === 'verified' || req.evidenceStatus === 'needs_review';
  }
  return req.proofStatus === 'verified' || req.proofStatus === 'needs_review';
}

function isAssumptionOrUnclear(req: RequirementItem): boolean {
  return (
    req.classification === 'unclear' ||
    req.evidenceStatus === 'invalid' ||
    req.evidenceStatus === 'needs_review'
  );
}

function formatSourceTag(req: RequirementItem): string {
  if (req.sourceLabel) return req.sourceLabel;
  if (req.origin === 'client_reply') return 'Client Reply';
  if (req.origin === 'manual') return 'Manual Entry';
  if (req.origin === 'sample') return 'Sample Data';
  return 'Original Client Request';
}

function toTableRow(req: RequirementItem): FinalBriefTableRow {
  return {
    label: REQUIREMENT_CATEGORY_LABELS[req.category],
    value: req.description,
    source: formatSourceTag(req),
    status: isConfirmedRequirement(req)
      ? req.evidenceStatus === 'needs_review'
        ? 'Confirmed (Review)'
        : 'Confirmed'
      : req.classification === 'unclear'
        ? 'Assumption / Unclear'
        : 'Missing',
  };
}

/**
 * Deterministic lightweight hash (djb2-style hex) over normalized document
 * payload so regenerating unchanged content never bumps the version number.
 */
function computeContentHash(payload: {
  title: string;
  subtitle: string;
  status: string;
  sections: FinalBriefSection[];
  unresolvedContradictions: FinalBriefContradictionRow[];
}): string {
  const serialized = JSON.stringify({
    title: payload.title,
    subtitle: payload.subtitle,
    status: payload.status,
    sections: payload.sections.map((s) => ({
      id: s.id,
      content: s.content ?? '',
      bullets: s.bullets ?? [],
      tableRows: s.tableRows ?? [],
      statusLabel: s.statusLabel,
    })),
    unresolvedContradictions: payload.unresolvedContradictions,
  });

  let hash = 5381;
  for (let i = 0; i < serialized.length; i += 1) {
    hash = ((hash << 5) + hash + serialized.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function buildContradictionsList(brief: BriefRecord): FinalBriefContradictionRow[] {
  const rows: FinalBriefContradictionRow[] = [];

  // Pending contradictory proposed updates from client replies (never silently applied)
  for (const upd of brief.proposedUpdates ?? []) {
    if (upd.status === 'pending' && upd.changeType === 'contradiction') {
      rows.push({
        id: upd.id,
        category: upd.category,
        previousValue: upd.previousValue,
        newValue: upd.newValue,
        sourceLabel: upd.sourceLabel,
        sourceQuote: upd.sourceQuote,
      });
    }
  }

  // Flagged contradictory requirements inside the source request
  for (const req of brief.requirements) {
    if (req.isContradictory) {
      rows.push({
        id: `req-conflict-${req.id}`,
        category: req.category,
        previousValue: null,
        newValue: req.description,
        sourceLabel: formatSourceTag(req),
        sourceQuote: req.sourceQuote,
      });
    }
  }

  return rows;
}

export function validateFinalBriefCompletion(params: {
  brief: BriefRecord;
  sections: FinalBriefSection[];
  unresolvedContradictions: FinalBriefContradictionRow[];
  assumptionsCount: number;
}): FinalBriefCompletionReport {
  const { brief, sections, unresolvedContradictions, assumptionsCount } = params;
  const warnings: FinalBriefCompletionWarning[] = [];

  const unansweredCriticalCount = brief.clarificationQuestions.filter(
    (q) => q.status !== 'answered' && q.priorityLevel === 'critical'
  ).length;

  const missingMandatorySections = sections
    .filter((s) => MANDATORY_SECTION_IDS.has(s.id) && s.statusLabel === 'not_specified')
    .map((s) => s.title);

  if (unansweredCriticalCount > 0) {
    warnings.push({
      id: 'warn-critical-questions',
      severity: 'critical',
      title: `${unansweredCriticalCount} critical clarification question${unansweredCriticalCount === 1 ? '' : 's'} unanswered`,
      detail: 'Resolve critical open questions before treating this brief as final sign-off.',
    });
  }

  if (unresolvedContradictions.length > 0) {
    warnings.push({
      id: 'warn-contradictions',
      severity: 'critical',
      title: `${unresolvedContradictions.length} unresolved contradiction${unresolvedContradictions.length === 1 ? '' : 's'} detected`,
      detail: 'Review the Unresolved Contradictions section and accept or reject conflicting updates.',
    });
  }

  if (missingMandatorySections.length > 0) {
    warnings.push({
      id: 'warn-missing-sections',
      severity: 'warning',
      title: `${missingMandatorySections.length} mandatory section${missingMandatorySections.length === 1 ? '' : 's'} marked "Not specified"`,
      detail: `Missing: ${missingMandatorySections.join(', ')}.`,
    });
  }

  if (assumptionsCount > 0) {
    warnings.push({
      id: 'warn-assumptions',
      severity: 'warning',
      title: `${assumptionsCount} assumption / unclear item${assumptionsCount === 1 ? '' : 's'} flagged separately`,
      detail: 'Assumptions are kept distinct from confirmed requirements and should be validated with the client.',
    });
  }

  const isReadyForFinal =
    unansweredCriticalCount === 0 &&
    unresolvedContradictions.length === 0 &&
    missingMandatorySections.length === 0;

  return {
    status: isReadyForFinal ? 'final' : 'draft',
    isReadyForFinal,
    unansweredCriticalCount,
    unresolvedContradictionsCount: unresolvedContradictions.length,
    missingMandatorySections,
    assumptionsCount,
    warnings,
  };
}

function sectionByCategories(params: {
  id: string;
  number: number;
  title: string;
  requirements: RequirementItem[];
  categories: RequirementCategory[];
  useTable?: boolean;
  emptyText?: string;
}): FinalBriefSection {
  const { id, number, title, requirements, categories, useTable = false, emptyText } = params;
  const relevant = requirements.filter(
    (r) => categories.includes(r.category) && r.classification !== 'missing'
  );
  const confirmed = relevant.filter(isConfirmedRequirement);
  const unclear = relevant.filter((r) => !isConfirmedRequirement(r));

  if (confirmed.length === 0 && unclear.length === 0) {
    return {
      id,
      number,
      title,
      content: emptyText ?? NOT_SPECIFIED,
      statusLabel: 'not_specified',
    };
  }

  if (useTable) {
    return {
      id,
      number,
      title,
      tableRows: [...confirmed, ...unclear].map(toTableRow),
      statusLabel: confirmed.length > 0 ? 'confirmed' : 'assumption',
      note:
        unclear.length > 0
          ? 'Items labelled "Assumption / Unclear" require client confirmation before commitment.'
          : undefined,
    };
  }

  const bullets = [
    ...confirmed.map((r) => `${r.description} [Confirmed · ${formatSourceTag(r)}]`),
    ...unclear.map((r) => `${r.description} [Assumption / Unclear · ${formatSourceTag(r)}]`),
  ];

  return {
    id,
    number,
    title,
    bullets,
    statusLabel: confirmed.length > 0 ? 'confirmed' : 'assumption',
  };
}

function buildTextSection(params: {
  id: string;
  number: number;
  title: string;
  requirements: RequirementItem[];
  categories: RequirementCategory[];
  fallbackText?: string;
}): FinalBriefSection {
  const { id, number, title, requirements, categories, fallbackText } = params;
  const relevant = requirements.filter(
    (r) => categories.includes(r.category) && r.classification !== 'missing'
  );
  const confirmed = relevant.filter(isConfirmedRequirement);
  const unclear = relevant.filter((r) => !isConfirmedRequirement(r));

  if (confirmed.length > 0) {
    return {
      id,
      number,
      title,
      content: confirmed.map((r) => r.description).join(' '),
      note:
        unclear.length > 0
          ? `Unconfirmed details (pending review): ${unclear.map((u) => u.description).join('; ')}`
          : undefined,
      statusLabel: 'confirmed',
    };
  }

  if (unclear.length > 0) {
    return {
      id,
      number,
      title,
      content: `Unconfirmed / Assumption: ${unclear.map((u) => u.description).join('; ')}`,
      statusLabel: 'assumption',
    };
  }

  const cleanedFallback = fallbackText?.trim();
  if (
    cleanedFallback &&
    !/^to be confirmed|^not specified/i.test(cleanedFallback)
  ) {
    return {
      id,
      number,
      title,
      content: cleanedFallback,
      statusLabel: 'confirmed',
    };
  }

  return {
    id,
    number,
    title,
    content: NOT_SPECIFIED,
    statusLabel: 'not_specified',
  };
}

export interface GenerateFinalBriefOutcome {
  document: FinalBriefDocument;
  versionIncremented: boolean;
  versions: FinalBriefDocument[];
}

/**
 * Generates a structured 18-section client-ready Final Brief document directly from
 * confirmed requirements, accepted client replies, and open clarification questions.
 * Rejected proposed updates are strictly EXCLUDED.
 * Unavailable information is always marked "Not specified".
 */
export function generateFinalBrief(
  brief: BriefRecord,
  options: { now?: string } = {}
): GenerateFinalBriefOutcome {
  const generatedAt = options.now ?? new Date().toISOString();
  const requirements = brief.requirements;

  const confirmedReqs = requirements.filter(isConfirmedRequirement);
  const assumptionReqs = requirements.filter(
    (r) => isAssumptionOrUnclear(r) && !r.isContradictory
  );
  const unresolvedContradictions = buildContradictionsList(brief);
  const rejectedCount = (brief.proposedUpdates ?? []).filter(
    (u) => u.status === 'rejected'
  ).length;
  const acceptedRepliesCount = (brief.clientReplies ?? []).length;

  const title = brief.document.title.trim() || brief.title.trim() || 'Untitled Project Brief';
  const subtitle = 'Evidence-Backed Project Specification & Scope Brief';
  const sourceSummary = [
    'Original Client Request',
    acceptedRepliesCount > 0
      ? `${acceptedRepliesCount} Client Repl${acceptedRepliesCount === 1 ? 'y' : 'ies'}`
      : null,
    rejectedCount > 0 ? `${rejectedCount} rejected change(s) excluded` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const openQuestions = brief.clarificationQuestions.filter((q) => q.status !== 'answered');

  const executiveSummaryText =
    confirmedReqs.length > 0
      ? `This specification consolidates ${confirmedReqs.length} confirmed requirement${confirmedReqs.length === 1 ? '' : 's'} verified against source documentation${acceptedRepliesCount > 0 ? ` and ${acceptedRepliesCount} processed client repl${acceptedRepliesCount === 1 ? 'y' : 'ies'}` : ''}. ${assumptionReqs.length > 0 ? `${assumptionReqs.length} item${assumptionReqs.length === 1 ? '' : 's'} remain flagged as assumptions or unclear. ` : ''}${openQuestions.length > 0 ? `${openQuestions.length} clarification question${openQuestions.length === 1 ? '' : 's'} remain open.` : 'No open clarification questions remain.'}`
      : NOT_SPECIFIED;

  const nonFunctionalReqs = requirements.filter(
    (r) =>
      r.classification !== 'missing' &&
      (r.category === 'constraint' ||
        /\b(performance|speed|lighthouse|accessibility|wcag|security|ssl|https|mobile|responsive|seo|uptime|scalab|compliance|gdpr)\b/i.test(
          r.description
        ))
  );

  const technicalReqs = requirements.filter(
    (r) =>
      r.classification !== 'missing' &&
      (r.category === 'constraint' ||
        /\b(api|database|integration|embed|cms|hosting|domain|stack|framework|auth|login|webhook|csv|pdf|email|ssl|backend|frontend)\b/i.test(
          r.description
        ))
  );

  const dependencies = requirements.filter(
    (r) =>
      r.classification !== 'missing' &&
      (r.category === 'content' ||
        r.category === 'responsibility' ||
        /\b(depend|third[- ]party|provide|supply|access|approval|account)\b/i.test(r.description))
  );

  const riskItems: string[] = [
    ...unresolvedContradictions.map(
      (c) => `Contradiction (${REQUIREMENT_CATEGORY_LABELS[c.category]}): ${c.newValue}`
    ),
    ...requirements
      .filter((r) => r.classification !== 'missing' && r.containsNegation)
      .map((r) => `Exclusion / negation to confirm: ${r.description}`),
    ...(brief.vagueTermFindings ?? []).map(
      (v) => `Ambiguous phrase "${v.term}": ${v.clarificationNeeded}`
    ),
  ];

  const sections: FinalBriefSection[] = [
    {
      id: 'project-title',
      number: 1,
      title: 'Project Title',
      content: title,
      statusLabel: brief.title.trim() ? 'confirmed' : 'not_specified',
    },
    {
      id: 'executive-summary',
      number: 2,
      title: 'Executive Summary',
      content: executiveSummaryText,
      statusLabel: confirmedReqs.length > 0 ? 'confirmed' : 'not_specified',
    },
    buildTextSection({
      id: 'project-objectives',
      number: 3,
      title: 'Project Objectives',
      requirements,
      categories: ['objective'],
      fallbackText: brief.document.objective,
    }),
    buildTextSection({
      id: 'target-audience',
      number: 4,
      title: 'Target Audience',
      requirements,
      categories: ['target_users'],
      fallbackText: brief.document.targetUsers,
    }),
    sectionByCategories({
      id: 'scope-of-work',
      number: 5,
      title: 'Scope of Work',
      requirements,
      categories: ['pages_screens', 'feature', 'deliverable', 'other'],
      useTable: true,
    }),
    sectionByCategories({
      id: 'functional-requirements',
      number: 6,
      title: 'Functional Requirements',
      requirements,
      categories: ['feature', 'pages_screens'],
      useTable: true,
    }),
    nonFunctionalReqs.length > 0
      ? {
          id: 'non-functional-requirements',
          number: 7,
          title: 'Non-Functional Requirements',
          bullets: nonFunctionalReqs.map(
            (r) =>
              `${r.description} [${isConfirmedRequirement(r) ? 'Confirmed' : 'Assumption / Unclear'} · ${formatSourceTag(r)}]`
          ),
          statusLabel: nonFunctionalReqs.some(isConfirmedRequirement)
            ? 'confirmed'
            : 'assumption',
        }
      : {
          id: 'non-functional-requirements',
          number: 7,
          title: 'Non-Functional Requirements',
          content: NOT_SPECIFIED,
          statusLabel: 'not_specified',
        },
    technicalReqs.length > 0
      ? {
          id: 'technical-requirements',
          number: 8,
          title: 'Technical Requirements',
          bullets: technicalReqs.map(
            (r) =>
              `${r.description} [${isConfirmedRequirement(r) ? 'Confirmed' : 'Assumption / Unclear'} · ${formatSourceTag(r)}]`
          ),
          statusLabel: technicalReqs.some(isConfirmedRequirement)
            ? 'confirmed'
            : 'assumption',
        }
      : {
          id: 'technical-requirements',
          number: 8,
          title: 'Technical Requirements',
          content: NOT_SPECIFIED,
          statusLabel: 'not_specified',
        },
    buildTextSection({
      id: 'design-ux',
      number: 9,
      title: 'Design and UI/UX Expectations',
      requirements,
      categories: ['design'],
      fallbackText: brief.document.designExpectations,
    }),
    buildTextSection({
      id: 'budget-cost',
      number: 10,
      title: 'Budget and Cost Constraints',
      requirements,
      categories: ['budget'],
      fallbackText: brief.document.budget,
    }),
    buildTextSection({
      id: 'timeline-milestones',
      number: 11,
      title: 'Timeline and Milestones',
      requirements,
      categories: ['timeline'],
      fallbackText: brief.document.timeline,
    }),
    sectionByCategories({
      id: 'deliverables',
      number: 12,
      title: 'Deliverables',
      requirements,
      categories: ['deliverable', 'pages_screens'],
      useTable: true,
    }),
    dependencies.length > 0
      ? {
          id: 'dependencies',
          number: 13,
          title: 'Dependencies',
          bullets: dependencies.map(
            (r) => `${r.description} [${isConfirmedRequirement(r) ? 'Confirmed' : 'Pending'} · ${formatSourceTag(r)}]`
          ),
          statusLabel: dependencies.some(isConfirmedRequirement) ? 'confirmed' : 'assumption',
        }
      : {
          id: 'dependencies',
          number: 13,
          title: 'Dependencies',
          content: NOT_SPECIFIED,
          statusLabel: 'not_specified',
        },
    assumptionReqs.length > 0
      ? {
          id: 'assumptions',
          number: 14,
          title: 'Assumptions',
          note: 'These items are NOT confirmed scope and require explicit client approval before work begins.',
          bullets: assumptionReqs.map(
            (r) => `${r.description} (${r.reason || 'Requires confirmation'})`
          ),
          statusLabel: 'assumption',
        }
      : {
          id: 'assumptions',
          number: 14,
          title: 'Assumptions',
          content: 'No unconfirmed assumptions recorded.',
          statusLabel: 'confirmed',
        },
    riskItems.length > 0
      ? {
          id: 'risks-constraints',
          number: 15,
          title: 'Risks and Constraints',
          bullets: riskItems,
          statusLabel: unresolvedContradictions.length > 0 ? 'unresolved' : 'assumption',
        }
      : {
          id: 'risks-constraints',
          number: 15,
          title: 'Risks and Constraints',
          content: NOT_SPECIFIED,
          statusLabel: 'not_specified',
        },
    openQuestions.length > 0
      ? {
          id: 'open-questions',
          number: 16,
          title: 'Open Questions',
          tableRows: openQuestions.map((q) => ({
            label: `#${q.priority} (${q.priorityLevel ?? 'high'})`,
            value: q.question,
            source: REQUIREMENT_CATEGORY_LABELS[q.relatedCategory],
            status: 'Open',
          })),
          statusLabel: 'unresolved',
        }
      : {
          id: 'open-questions',
          number: 16,
          title: 'Open Questions',
          content: 'No open clarification questions remaining.',
          statusLabel: 'confirmed',
        },
    sectionByCategories({
      id: 'client-responsibilities',
      number: 17,
      title: 'Client Responsibilities',
      requirements,
      categories: ['responsibility'],
      useTable: true,
    }),
    buildTextSection({
      id: 'success-criteria',
      number: 18,
      title: 'Success Criteria',
      requirements,
      categories: ['completion_criteria'],
      fallbackText: brief.document.definitionOfDone,
    }),
  ];

  const completionReport = validateFinalBriefCompletion({
    brief,
    sections,
    unresolvedContradictions,
    assumptionsCount: assumptionReqs.length,
  });

  const contentHash = computeContentHash({
    title,
    subtitle,
    status: completionReport.status,
    sections,
    unresolvedContradictions,
  });

  const existingVersions = brief.finalBriefVersions ?? (brief.finalBrief ? [brief.finalBrief] : []);
  const latest = brief.finalBrief ?? existingVersions[0];

  // Version management: keep version identical when content hash has NOT changed
  if (latest && latest.contentHash === contentHash) {
    return {
      document: latest,
      versionIncremented: false,
      versions: existingVersions,
    };
  }

  const nextVersionNumber = latest ? latest.versionNumber + 1 : 1;
  const nextVersion = latest ? `1.${nextVersionNumber - 1}` : '1.0';

  const document: FinalBriefDocument = {
    version: nextVersion,
    versionNumber: nextVersionNumber,
    contentHash,
    status: completionReport.status,
    generatedAt,
    title,
    subtitle,
    clientLabel: brief.clientLabel,
    sourceSummary,
    sections,
    unresolvedContradictions,
    completionReport,
  };

  return {
    document,
    versionIncremented: Boolean(latest),
    versions: [document, ...existingVersions],
  };
}
