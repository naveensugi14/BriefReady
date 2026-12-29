import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  FileText,
  Info,
  ListChecks,
  MessageSquareQuote,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ClarificationPanel } from '@/components/clarification/ClarificationPanel';
import { ReadinessSummaryCard } from '@/components/gap-check/ReadinessSummaryCard';
import { AddRequirementForm } from '@/components/proof-check/AddRequirementForm';
import { HighlightedSourceText } from '@/components/proof-check/HighlightedSourceText';
import { ClientReplySection } from '@/components/reply-loop/ClientReplySection';
import { ChecklistItem } from '@/components/ui/ChecklistItem';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { RequirementCard } from '@/components/ui/RequirementCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { WorkflowSteps } from '@/components/ui/WorkflowSteps';
import type {
  RequirementDraftInput,
  RequirementUpdateOutcome,
} from '@/lib/brief-generator/generateBrief';
import { recalculateReviewState } from '@/lib/gap-check/readiness';
import { DEFAULT_SOURCE_ID } from '@/lib/proof-check/proofCheck';
import { buildAllSources } from '@/lib/reply-loop/replyLoop';
import type {
  AppPage,
  BriefRecord,
  ClarificationQuestion,
  QuestionPriorityLevel,
  RequirementCategory,
  RequirementClassification,
  RequirementItem,
} from '@/types/brief';

interface AnalysisReviewPageProps {
  brief: BriefRecord;
  onBackToNewBrief: () => void;
  onOpenPreview: () => void;
  onNavigate: (page: AppPage) => void;
  onSaveBrief: () => void;
  savedFeedback: boolean;
  onUpdateRequirement: (id: string, draft: RequirementDraftInput) => RequirementUpdateOutcome;
  onAddRequirement: (draft: RequirementDraftInput) => RequirementUpdateOutcome;
  onDeleteRequirement: (id: string) => void;
  onGenerateQuestions: () => void;
  onAddCustomQuestion: (params: {
    question: string;
    whyItMatters: string;
    relatedCategory: RequirementCategory;
    priorityLevel: QuestionPriorityLevel;
  }) => void;
  onUpdateQuestion: (id: string, patch: Partial<ClarificationQuestion>) => void;
  onDeleteQuestion: (id: string) => void;
  onReorderQuestions: (fromIndex: number, toIndex: number) => void;
  replyText: string;
  onChangeReplyText: (text: string) => void;
  onSubmitReply: () => void;
  onRunReplyFallback: () => void;
  isAnalysingReply: boolean;
  replyError: { message: string; canUseFallback: boolean } | null;
  onAcceptUpdate: (updateId: string) => void;
  onRejectUpdate: (updateId: string) => void;
}

type RequirementFilter = 'all' | RequirementClassification;

export function AnalysisReviewPage({
  brief,
  onBackToNewBrief,
  onOpenPreview,
  onNavigate,
  onSaveBrief,
  savedFeedback,
  onUpdateRequirement,
  onAddRequirement,
  onDeleteRequirement,
  onGenerateQuestions,
  onAddCustomQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
  replyText,
  onChangeReplyText,
  onSubmitReply,
  onRunReplyFallback,
  isAnalysingReply,
  replyError,
  onAcceptUpdate,
  onRejectUpdate,
}: AnalysisReviewPageProps) {
  const [filter, setFilter] = useState<RequirementFilter>('all');
  const [activeHighlightReqId, setActiveHighlightReqId] = useState<string | null>(null);
  const [activeOccurrenceIndex, setActiveOccurrenceIndex] = useState(0);
  const [showAddForm, setShowAddForm] = useState(false);

  // Verify ALL requirements against their true source (Original Request OR Client Reply!)
  const sources = useMemo(() => buildAllSources(brief), [brief]);

  const reviewState = useMemo(
    () => recalculateReviewState(brief.requirements, sources),
    [brief.requirements, sources]
  );

  const checkedRequirements = reviewState.proofCheck.requirements;
  const proofSummary = reviewState.proofCheck.summary;
  const gapCheck = reviewState.gapCheck;
  const readiness = reviewState.readiness;

  const activeHighlightReq = activeHighlightReqId
    ? checkedRequirements.find((r) => r.id === activeHighlightReqId) ?? null
    : null;

  const activeHighlightSource =
    activeHighlightReq && (activeHighlightReq.sourceId ?? DEFAULT_SOURCE_ID) === DEFAULT_SOURCE_ID
      ? activeHighlightReq
      : null;

  const filteredRequirements =
    filter === 'all'
      ? checkedRequirements
      : checkedRequirements.filter((req) => req.classification === filter);

  const confirmedCount = checkedRequirements.filter((r) => r.classification === 'confirmed').length;
  const unclearCount = checkedRequirements.filter((r) => r.classification === 'unclear').length;
  const missingCount = checkedRequirements.filter((r) => r.classification === 'missing').length;

  const isLiveGemini = brief.analysisSource === 'gemini';
  const isFallback = brief.analysisSource === 'fallback';
  const isSample = brief.isSampleData;

  const handleLocateQuote = (requirement: RequirementItem) => {
    if (activeHighlightReqId === requirement.id) {
      const total = requirement.occurrences?.length ?? 0;
      if (total > 1) {
        setActiveOccurrenceIndex((prev) => (prev + 1) % total);
      }
      return;
    }
    setActiveHighlightReqId(requirement.id);
    setActiveOccurrenceIndex(0);
  };

  const tabs: { id: RequirementFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: checkedRequirements.length },
    { id: 'confirmed', label: 'Confirmed', count: confirmedCount },
    { id: 'unclear', label: 'Unclear', count: unclearCount },
    { id: 'missing', label: 'Missing', count: missingCount },
  ];

  const sourceBadge = isLiveGemini ? (
    <StatusBadge status="ai" label="Gemini AI Analysis" />
  ) : isFallback ? (
    <StatusBadge status="fallback" label="Rule-Based Fallback" />
  ) : (
    <StatusBadge status="sample" label="Demonstration Data" />
  );

  const vagueFindings = brief.vagueTermFindings ?? [];
  const warnings = brief.warnings ?? [];
  const meta = brief.analysisMeta;
  const openQuestionsCount = brief.clarificationQuestions.filter(
    (q) => q.status !== 'answered'
  ).length;

  return (
    <div className="space-y-5">
      <WorkflowSteps currentPage="analysis-review" onNavigate={onNavigate} />

      <PageHeader
        title="Analysis Review"
        description={`Reviewing: ${brief.title}`}
        badge={sourceBadge}
        actions={
          <>
            <PrimaryButton
              variant="secondary"
              size="md"
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              onClick={onBackToNewBrief}
            >
              Edit Request
            </PrimaryButton>
            <PrimaryButton
              variant="secondary"
              size="md"
              leftIcon={
                savedFeedback ? (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                )
              }
              onClick={onSaveBrief}
            >
              {savedFeedback ? 'Saved' : 'Save Brief'}
            </PrimaryButton>
            <PrimaryButton
              variant="primary"
              size="md"
              leftIcon={<FileText className="h-4 w-4" aria-hidden="true" />}
              onClick={onOpenPreview}
            >
              Final Brief &amp; Export
            </PrimaryButton>
          </>
        }
      />

      {isSample ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs leading-relaxed text-sky-950"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Demonstration data — sample brief.</p>
            <p className="mt-0.5 text-sky-900">
              Edit requirements, generate clarification questions, or test pasting a client reply
              below — changes save to a local working copy in browser storage.
            </p>
          </div>
        </div>
      ) : isFallback ? (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Rule-based fallback mode — Gemini AI was unavailable.
            </p>
            <p className="mt-0.5 text-amber-900">
              Review requirements, manage clarification questions, and process client replies below.
              Every change recalculates Proof Check, Gap Check, and Start Readiness automatically.
            </p>
          </div>
        </div>
      ) : (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs leading-relaxed text-indigo-950"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Evidence-checked AI analysis — quote matching does not prove correct interpretation.
            </p>
            <p className="mt-0.5 text-indigo-900">
              Edit AI mistakes, ask ranked clarification questions, and paste client replies to
              resolve blockers without silently overwriting earlier statements.
              {meta && (meta.redactions.emails > 0 || meta.redactions.phones > 0)
                ? ` Privacy masking redacted ${meta.redactions.emails} email(s) and ${meta.redactions.phones} phone number(s).`
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* Start Readiness & Critical Blockers Summary */}
      <ReadinessSummaryCard readiness={readiness} />

      {/* Proof Check Summary Strip with proportional bar */}
      <section
        aria-label="Proof Check verification status"
        className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Proof Check Verification
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
            <StatusBadge status="verified" label={`Verified: ${proofSummary.verifiedCount}`} />
            <StatusBadge status="invalid" label={`Invalid: ${proofSummary.invalidCount}`} />
            <StatusBadge
              status="missing_evidence"
              label={`Missing Evidence: ${proofSummary.missingEvidenceCount}`}
            />
            <StatusBadge
              status="needs_review"
              label={`Needs Review: ${proofSummary.needsReviewCount}`}
            />
          </div>
        </div>
        {checkedRequirements.length > 0 ? (
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div
              className="bg-emerald-500 transition-all duration-300"
              style={{
                width: `${(proofSummary.verifiedCount / checkedRequirements.length) * 100}%`,
              }}
            />
            <div
              className="bg-amber-400 transition-all duration-300"
              style={{
                width: `${(proofSummary.needsReviewCount / checkedRequirements.length) * 100}%`,
              }}
            />
            <div
              className="bg-rose-500 transition-all duration-300"
              style={{
                width: `${(proofSummary.invalidCount / checkedRequirements.length) * 100}%`,
              }}
            />
            <div
              className="bg-slate-300 transition-all duration-300"
              style={{
                width: `${(proofSummary.missingEvidenceCount / checkedRequirements.length) * 100}%`,
              }}
            />
          </div>
        ) : null}
      </section>

      {warnings.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            Validation &amp; Review Warnings
          </div>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
            {warnings.map((warning) => (
              <li key={warning} className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                  aria-hidden="true"
                />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Main two-column review layout */}
      <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
        {/* Original client request panel (sticky on wide screens) */}
        <section className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MessageSquareQuote className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Original Client Request
              </div>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                {isSample ? 'Sample Source' : 'Unchanged Source'}
              </span>
            </div>

            <HighlightedSourceText
              sourceText={brief.originalRequest}
              occurrences={activeHighlightSource?.occurrences ?? []}
              activeOccurrenceIndex={activeOccurrenceIndex}
              activeQuoteLabel={activeHighlightSource?.category.replace(/_/g, ' ') ?? null}
              onSelectOccurrence={setActiveOccurrenceIndex}
              onClearHighlight={() => {
                setActiveHighlightReqId(null);
                setActiveOccurrenceIndex(0);
              }}
            />

            <p className="mt-2.5 text-[11px] text-slate-500">
              Original text is preserved read-only. Client reply quotes are verified separately
              against their reply source.
            </p>

            {vagueFindings.length > 0 ? (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Vague Language Detected ({vagueFindings.length})
                </p>
                <ul className="mt-2.5 space-y-2.5">
                  {vagueFindings.map((finding, idx) => (
                    <li
                      key={`${finding.term}-${idx}`}
                      className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs"
                    >
                      <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                        “{finding.term}”
                      </span>
                      <p className="mt-1.5 text-[11px] italic text-slate-700">
                        “{finding.quote}”
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-amber-950">
                        <span className="font-medium">Clarify: </span>
                        {finding.clarificationNeeded}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : brief.vagueTerms.length > 0 ? (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {isSample ? 'Flagged Vague Terms (Demo)' : 'Flagged Vague Terms'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {brief.vagueTerms.map((term) => (
                    <span
                      key={term}
                      className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                    >
                      “{term}”
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Requirements, Gap Check, Clarification Questions, and Client Reply Loop */}
        <section className="space-y-6">
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Requirement Evidence</h2>
                <p className="text-xs text-slate-500">
                  Edit descriptions, classifications, categories, quotations, or add missing
                  requirements manually.
                </p>
              </div>

              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setShowAddForm((prev) => !prev)}
              >
                Add Requirement
              </PrimaryButton>
            </div>

            <div
              role="tablist"
              aria-label="Filter requirements by status"
              className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-1 shadow-xs"
            >
              {tabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFilter(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`tabular-nums text-[10px] ${
                        active ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {showAddForm ? (
              <AddRequirementForm
                onAdd={onAddRequirement}
                onCancel={() => setShowAddForm(false)}
              />
            ) : null}

            <div className="space-y-3">
              {filteredRequirements.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-xs text-slate-500">
                  No requirements match the selected filter.
                </div>
              ) : (
                filteredRequirements.map((requirement) => (
                  <RequirementCard
                    key={requirement.id}
                    requirement={requirement}
                    isHighlighted={activeHighlightReqId === requirement.id}
                    onLocateQuote={handleLocateQuote}
                    editable
                    onSaveEdit={onUpdateRequirement}
                    onDelete={onDeleteRequirement}
                  />
                ))
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ListChecks className="h-4 w-4 text-slate-500" aria-hidden="true" />
                Project Completeness Checklist (Gap Check)
              </div>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {gapCheck.coveredCount} covered · {gapCheck.partialCount} partial ·{' '}
                {gapCheck.missingCount} missing ({gapCheck.totalItems} total)
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {gapCheck.items.map((item) => (
                <ChecklistItem key={item.id} item={item} />
              ))}
            </div>
          </div>

          {/* Part A: Clarification Engine */}
          <ClarificationPanel
            questions={brief.clarificationQuestions}
            onGenerate={onGenerateQuestions}
            onAddCustom={onAddCustomQuestion}
            onUpdate={onUpdateQuestion}
            onDelete={onDeleteQuestion}
            onReorder={onReorderQuestions}
          />

          {/* Part B: Client Reply Loop */}
          <ClientReplySection
            replyText={replyText}
            onChangeReplyText={onChangeReplyText}
            onSubmitReply={onSubmitReply}
            onRunReplyFallback={onRunReplyFallback}
            isAnalysingReply={isAnalysingReply}
            replyError={replyError}
            clientReplies={brief.clientReplies ?? []}
            proposedUpdates={brief.proposedUpdates ?? []}
            updateHistory={brief.updateHistory ?? []}
            onAcceptUpdate={onAcceptUpdate}
            onRejectUpdate={onRejectUpdate}
            openQuestionsCount={openQuestionsCount}
          />
        </section>
      </div>
    </div>
  );
}
