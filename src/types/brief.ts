export type RequirementClassification = 'confirmed' | 'unclear' | 'missing';

export type RequirementCategory =
  | 'objective'
  | 'target_users'
  | 'pages_screens'
  | 'feature'
  | 'deliverable'
  | 'content'
  | 'design'
  | 'constraint'
  | 'timeline'
  | 'budget'
  | 'responsibility'
  | 'completion_criteria'
  | 'other';

export const REQUIREMENT_CATEGORY_LABELS: Record<RequirementCategory, string> = {
  objective: 'Project Objective',
  target_users: 'Target Users',
  pages_screens: 'Pages and Screens',
  feature: 'Features',
  deliverable: 'Deliverables',
  content: 'Content',
  design: 'Design',
  constraint: 'Technical Constraint',
  timeline: 'Timeline',
  budget: 'Budget',
  responsibility: 'Responsibilities',
  completion_criteria: 'Definition of Done',
  other: 'Other',
};

export const REQUIREMENT_CATEGORY_OPTIONS: readonly RequirementCategory[] = [
  'objective',
  'target_users',
  'pages_screens',
  'feature',
  'deliverable',
  'content',
  'design',
  'constraint',
  'timeline',
  'budget',
  'responsibility',
  'completion_criteria',
  'other',
] as const;

export interface GapChecklistDefinition {
  id: GapChecklistCategoryId;
  label: string;
}

export type GapChecklistCategoryId =
  | 'project_objective'
  | 'target_users'
  | 'pages_screens'
  | 'features'
  | 'content'
  | 'design_expectations'
  | 'deadline'
  | 'budget'
  | 'responsibilities'
  | 'definition_of_done';

export const GAP_CHECKLIST_ITEMS: readonly GapChecklistDefinition[] = [
  { id: 'project_objective', label: 'Project objective' },
  { id: 'target_users', label: 'Target users' },
  { id: 'pages_screens', label: 'Pages/screens' },
  { id: 'features', label: 'Features' },
  { id: 'content', label: 'Content' },
  { id: 'design_expectations', label: 'Design expectations' },
  { id: 'deadline', label: 'Deadline' },
  { id: 'budget', label: 'Budget' },
  { id: 'responsibilities', label: 'Responsibilities' },
  { id: 'definition_of_done', label: 'Definition of done' },
] as const;

export type ProofStatus = 'verified' | 'unverified' | 'needs_review' | 'not_applicable';

export type EvidenceStatus = 'verified' | 'invalid' | 'missing_evidence' | 'needs_review';

export type RequirementOrigin = 'ai' | 'manual' | 'sample' | 'client_reply';

export interface SourceDocument {
  id: string;
  label: string;
  text: string;
}

export interface QuoteOccurrence {
  occurrenceIndex: number;
  startOffset: number;
  endOffset: number;
  sentence: string;
}

export interface RequirementItem {
  id: string;
  description: string;
  classification: RequirementClassification;
  sourceQuote: string | null;
  reason: string;
  category: RequirementCategory;
  proofStatus: ProofStatus;
  origin?: RequirementOrigin;
  userNote?: string;
  evidenceStatus?: EvidenceStatus;
  sourceId?: string;
  sourceLabel?: string;
  sourceType?: 'original_request' | 'client_reply';
  updatedAt?: string;
  enclosingSentence?: string;
  occurrences?: QuoteOccurrence[];
  negationWarning?: string;
  invalidReason?: string;
  containsNegation?: boolean;
  isContradictory?: boolean;
  validationNote?: string;
}

export interface ProofCheckSummary {
  verifiedCount: number;
  invalidCount: number;
  missingEvidenceCount: number;
  needsReviewCount: number;
  downgradedCount: number;
  repeatedMatchesCount: number;
}

export interface ProofCheckResult {
  requirements: RequirementItem[];
  summary: ProofCheckSummary;
}

export interface VagueTermFinding {
  term: string;
  quote: string;
  clarificationNeeded: string;
}

export type AnalysisSource = 'gemini' | 'fallback' | 'sample';

export interface AnalysisMeta {
  redactions: {
    emails: number;
    phones: number;
  };
  rejectedQuotesCount: number;
  negationFlaggedCount: number;
  contradictionCount: number;
  model?: string;
}

export interface AnalysisResult {
  source: Exclude<AnalysisSource, 'sample'>;
  projectTitle: string;
  summary: string;
  originalRequest: string;
  requirements: RequirementItem[];
  vagueTerms: VagueTermFinding[];
  checklist: GapChecklistEntry[];
  warnings: string[];
  meta: AnalysisMeta;
  analysedAt: string;
}

export type ChecklistCoverage = 'covered' | 'partial' | 'missing';

export interface GapChecklistEntry {
  id: GapChecklistCategoryId;
  label: string;
  coverage: ChecklistCoverage;
  summary: string;
}

export interface GapCheckResult {
  items: GapChecklistEntry[];
  totalItems: number;
  coveredCount: number;
  partialCount: number;
  missingCount: number;
}

export type ReadinessBlockerId =
  | 'unclear_scope'
  | 'missing_deadline'
  | 'missing_content'
  | 'undefined_done'
  | 'invalid_evidence';

export interface ReadinessBlocker {
  id: ReadinessBlockerId;
  label: string;
  detail: string;
  severity: 'critical' | 'warning';
}

export interface ReadinessSummary {
  status: BriefReadinessStatus;
  isReady: boolean;
  blockers: ReadinessBlocker[];
  criticalBlockersCount: number;
  totalChecklistItems: number;
  coveredCount: number;
  partialCount: number;
  missingCount: number;
}

export type QuestionStatus = 'open' | 'answered' | 'dismissed';
export type QuestionPriorityLevel = 'critical' | 'high' | 'medium';

export interface ClarificationQuestion {
  id: string;
  priority: number;
  priorityLevel?: QuestionPriorityLevel;
  question: string;
  whyItMatters: string;
  relatedCategory: RequirementCategory;
  relatedRequirementId?: string;
  status?: QuestionStatus;
  selected?: boolean;
  isCustom?: boolean;
  answerSummary?: string;
  answeredSourceLabel?: string;
  answeredAt?: string;
}

export interface ClientReplyRecord {
  id: string;
  label: string;
  text: string;
  receivedAt: string;
  analysisSource: 'gemini' | 'fallback';
  redactions: {
    emails: number;
    phones: number;
  };
  unansweredQuestionIds: string[];
  warnings: string[];
}

export type ProposedUpdateStatus = 'pending' | 'accepted' | 'rejected';
export type ProposedChangeType = 'new' | 'updated' | 'contradiction';

export interface ProposedBriefUpdate {
  id: string;
  replyId: string;
  replyLabel: string;
  createdAt: string;
  decidedAt?: string;
  status: ProposedUpdateStatus;
  changeType: ProposedChangeType;
  targetRequirementId?: string;
  category: RequirementCategory;
  previousValue: string | null;
  newValue: string;
  proposedClassification: RequirementClassification;
  sourceId: string;
  sourceLabel: string;
  sourceType: 'original_request' | 'client_reply';
  sourceQuote: string | null;
  evidenceStatus: EvidenceStatus;
  whatChanged: string;
  invalidReason?: string;
  containsNegation?: boolean;
  questionId?: string;
}

export interface UpdateHistoryEntry {
  id: string;
  timestamp: string;
  action: 'reply_analysed' | 'update_accepted' | 'update_rejected';
  replyLabel?: string;
  category?: RequirementCategory;
  previousValue?: string | null;
  newValue?: string;
  sourceQuote?: string | null;
  summary: string;
}

export interface BriefDocumentSection {
  title: string;
  objective: string;
  targetUsers?: string;
  summary?: string;
  confirmedScope: string[];
  deliverables: string[];
  designExpectations?: string;
  constraints: string[];
  budget?: string;
  responsibilities: string[];
  timeline: string;
  definitionOfDone: string;
  acceptanceConditions?: string[];
  unresolvedDecisions: string[];
}

export interface BriefConsistencyReport {
  isConsistent: boolean;
  issues: string[];
  contradictionItems: string[];
  unverifiedConfirmedCount: number;
}

export type BriefReadinessStatus = 'ready' | 'needs_clarification' | 'draft';

export type FinalBriefStatus = 'final' | 'draft';

export type FinalBriefSectionStatus =
  | 'confirmed'
  | 'assumption'
  | 'unresolved'
  | 'not_specified';

export interface FinalBriefTableRow {
  label: string;
  value: string;
  source?: string;
  status?: string;
}

export interface FinalBriefSection {
  id: string;
  number: number;
  title: string;
  content?: string;
  bullets?: string[];
  tableRows?: FinalBriefTableRow[];
  statusLabel: FinalBriefSectionStatus;
  note?: string;
}

export interface FinalBriefContradictionRow {
  id: string;
  category: RequirementCategory;
  previousValue: string | null;
  newValue: string;
  sourceLabel: string;
  sourceQuote: string | null;
}

export interface FinalBriefCompletionWarning {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  detail: string;
}

export interface FinalBriefCompletionReport {
  status: FinalBriefStatus;
  isReadyForFinal: boolean;
  unansweredCriticalCount: number;
  unresolvedContradictionsCount: number;
  missingMandatorySections: string[];
  assumptionsCount: number;
  warnings: FinalBriefCompletionWarning[];
}

export interface FinalBriefDocument {
  version: string;
  versionNumber: number;
  contentHash: string;
  status: FinalBriefStatus;
  generatedAt: string;
  title: string;
  subtitle: string;
  clientLabel: string;
  sourceSummary: string;
  sections: FinalBriefSection[];
  unresolvedContradictions: FinalBriefContradictionRow[];
  completionReport: FinalBriefCompletionReport;
}

export interface BriefRecord {
  id: string;
  title: string;
  clientLabel: string;
  updatedAt: string;
  savedAt?: string;
  readinessStatus: BriefReadinessStatus;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  isSampleData: boolean;
  hasManualEdits?: boolean;
  analysisSource?: AnalysisSource;
  originalRequest: string;
  vagueTerms: string[];
  vagueTermFindings?: VagueTermFinding[];
  requirements: RequirementItem[];
  checklist: GapChecklistEntry[];
  clarificationQuestions: ClarificationQuestion[];
  clientReplies?: ClientReplyRecord[];
  proposedUpdates?: ProposedBriefUpdate[];
  updateHistory?: UpdateHistoryEntry[];
  finalBrief?: FinalBriefDocument;
  finalBriefVersions?: FinalBriefDocument[];
  document: BriefDocumentSection;
  warnings?: string[];
  analysisMeta?: AnalysisMeta;
}

export type AppPage =
  | 'overview'
  | 'new-brief'
  | 'my-briefs'
  | 'how-it-works'
  | 'settings'
  | 'analysis-review'
  | 'brief-preview'
  | 'final-brief';
