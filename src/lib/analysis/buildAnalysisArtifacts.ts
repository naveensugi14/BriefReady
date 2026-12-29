import type {
  AnalysisResult,
  BriefRecord,
  GapChecklistEntry,
  RequirementItem,
} from '../../types/brief.js';
import { generateProjectBrief } from '../brief-generator/generateBrief.js';
import { generateClarificationQuestions } from '../clarification/generateQuestions.js';
import { runGapCheck } from '../gap-check/gapCheck.js';
import { recalculateReviewState } from '../gap-check/readiness.js';
import { DEFAULT_SOURCE_ID, DEFAULT_SOURCE_LABEL } from '../proof-check/proofCheck.js';

export function deriveChecklistFromRequirements(
  requirements: RequirementItem[]
): GapChecklistEntry[] {
  return runGapCheck(requirements).items;
}

export function buildBriefRecordFromAnalysis(analysis: AnalysisResult): BriefRecord {
  const taggedRequirements: RequirementItem[] = analysis.requirements.map((req) => ({
    ...req,
    origin: req.origin ?? (analysis.source === 'gemini' ? 'ai' : 'ai'),
  }));

  const reviewState = recalculateReviewState(taggedRequirements, [
    {
      id: DEFAULT_SOURCE_ID,
      label: DEFAULT_SOURCE_LABEL,
      text: analysis.originalRequest,
    },
  ]);

  const checkedRequirements = reviewState.proofCheck.requirements;
  const confirmed = checkedRequirements.filter((r) => r.classification === 'confirmed');
  const unclear = checkedRequirements.filter((r) => r.classification === 'unclear');
  const missing = checkedRequirements.filter((r) => r.classification === 'missing');
  const document = generateProjectBrief(
    analysis.projectTitle,
    checkedRequirements,
    analysis.summary
  );

  const clarificationQuestions = generateClarificationQuestions({
    requirements: checkedRequirements,
    checklist: reviewState.gapCheck.items,
    vagueTerms: analysis.vagueTerms,
  });

  return {
    id: `analysis-${Date.now()}`,
    title: document.title,
    clientLabel:
      analysis.source === 'gemini'
        ? 'Live AI analysis'
        : 'Rule-based fallback (AI unavailable)',
    updatedAt: 'Just now',
    readinessStatus: reviewState.readiness.status,
    confirmedCount: confirmed.length,
    unclearCount: unclear.length,
    missingCount: missing.length,
    isSampleData: false,
    hasManualEdits: false,
    analysisSource: analysis.source,
    originalRequest: analysis.originalRequest,
    vagueTerms: analysis.vagueTerms.map((v) => v.term),
    vagueTermFindings: analysis.vagueTerms,
    requirements: checkedRequirements,
    checklist: reviewState.gapCheck.items,
    clarificationQuestions,
    clientReplies: [],
    proposedUpdates: [],
    updateHistory: [],
    warnings: analysis.warnings,
    analysisMeta: analysis.meta,
    document,
  };
}
