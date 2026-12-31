import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  FileCheck2,
  Pencil,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { EditableBulletList } from '@/components/brief/EditableBulletList';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { WorkflowSteps } from '@/components/ui/WorkflowSteps';
import {
  formatCompleteBrief,
  formatCompletionSection,
  formatConfirmedScopeSection,
  formatConstraintsSection,
  formatDeliverablesSection,
  formatOverviewSection,
  formatUnresolvedSection,
} from '@/lib/brief-generator/formatBrief';
import { checkBriefConsistency } from '@/lib/brief-generator/generateBrief';
import { copyTextToClipboard } from '@/lib/clipboard';
import { buildSafeSlug, triggerBlobDownload } from '@/lib/download';
import type { AppPage, BriefDocumentSection, BriefRecord } from '@/types/brief';

interface BriefPreviewPageProps {
  brief: BriefRecord;
  onBackToAnalysis: () => void;
  onNavigate: (page: AppPage) => void;
  onUpdateDocument: (nextDocument: BriefDocumentSection) => void;
  onResetDocument: () => void;
  onSaveBrief: () => void;
  savedFeedback: boolean;
}

type CopyKey =
  | 'complete'
  | 'overview'
  | 'scope'
  | 'deliverables'
  | 'constraints'
  | 'completion'
  | 'unresolved';

export function BriefPreviewPage({
  brief,
  onBackToAnalysis,
  onNavigate,
  onUpdateDocument,
  onResetDocument,
  onSaveBrief,
  savedFeedback,
}: BriefPreviewPageProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{ key: CopyKey; ok: boolean } | null>(null);

  const doc = brief.document;
  const isFallback = brief.analysisSource === 'fallback';

  const consistency = useMemo(
    () => checkBriefConsistency(doc, brief.requirements),
    [doc, brief.requirements]
  );

  const totalChecklistCount = brief.checklist.length || 10;
  const coveredChecklistCount = brief.checklist.filter((c) => c.coverage === 'covered').length;
  const partialChecklistCount = brief.checklist.filter((c) => c.coverage === 'partial').length;
  const completenessPct = Math.round((coveredChecklistCount / totalChecklistCount) * 100);
  const partialPct = Math.round((partialChecklistCount / totalChecklistCount) * 100);

  const triggerCopy = async (key: CopyKey, text: string) => {
    const ok = await copyTextToClipboard(text);
    setCopyFeedback({ key, ok });
    window.setTimeout(() => setCopyFeedback(null), 2200);
  };

  const patchDoc = (partial: Partial<BriefDocumentSection>) => {
    onUpdateDocument({ ...doc, ...partial });
  };

  const renderSectionCopyButton = (key: CopyKey, label: string, text: string) => {
    const state = copyFeedback?.key === key ? (copyFeedback.ok ? 'copied' : 'failed') : 'idle';
    return (
      <button
        type="button"
        onClick={() => void triggerCopy(key, text)}
        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
      >
        {state === 'copied' ? (
          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3 w-3" aria-hidden="true" />
        )}
        <span>{state === 'copied' ? 'Copied' : state === 'failed' ? 'Failed' : label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <WorkflowSteps currentPage="brief-preview" onNavigate={onNavigate} />

      <div className="no-print space-y-3">
        <PageHeader
          title="Brief Preview"
          description="Structured, editable project specification keeping confirmed scope strictly separated from unresolved decisions."
          badge={
            isFallback ? (
              <StatusBadge status="fallback" label="Rule-Based Draft" />
            ) : (
              <StatusBadge status="ai" label="Evidence-Backed Brief" />
            )
          }
        />

        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={onBackToAnalysis}
              >
                Back to Analysis
              </PrimaryButton>
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setIsEditing((prev) => !prev)}
              >
                {isEditing ? 'Done Editing' : 'Edit Brief'}
              </PrimaryButton>
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={
                  savedFeedback ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
                onClick={onSaveBrief}
              >
                {savedFeedback ? 'Saved' : 'Save'}
              </PrimaryButton>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => {
                  const md = formatCompleteBrief(doc, false);
                  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                  triggerBlobDownload(blob, buildSafeSlug(doc.title, 'md'));
                }}
              >
                Export Markdown
              </PrimaryButton>
              <PrimaryButton
                variant="secondary"
                size="sm"
                leftIcon={<Printer className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => window.print()}
              >
                Save as PDF
              </PrimaryButton>
              <PrimaryButton
                variant="primary"
                size="sm"
                leftIcon={
                  copyFeedback?.key === 'complete' && copyFeedback.ok ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
                onClick={() => void triggerCopy('complete', formatCompleteBrief(doc, false))}
              >
                {copyFeedback?.key === 'complete'
                  ? copyFeedback.ok
                    ? 'Brief Copied'
                    : 'Copy Failed'
                  : 'Copy Complete Brief'}
              </PrimaryButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Copy:
              </span>
              {renderSectionCopyButton('scope', 'Confirmed Scope', formatConfirmedScopeSection(doc))}
              {renderSectionCopyButton('deliverables', 'Deliverables', formatDeliverablesSection(doc))}
              {renderSectionCopyButton(
                'unresolved',
                'Unresolved Decisions',
                formatUnresolvedSection(doc)
              )}
            </div>

            <div className="flex items-center gap-2">
              {brief.hasManualEdits ? (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                  Edited
                </span>
              ) : null}
              {confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-600">Reset to generated content?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDocument();
                      setConfirmReset(false);
                    }}
                    className="rounded-md bg-amber-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-amber-700"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Generated
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Consistency warnings */}
      {!consistency.isConsistent ? (
        <div
          role="note"
          className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Brief Consistency Check
          </div>
          <ul className="mt-1.5 space-y-1">
            {consistency.issues.map((issue) => (
              <li key={issue}>• {issue}</li>
            ))}
          </ul>
          {consistency.contradictionItems.length > 0 ? (
            <p className="mt-2 border-t border-amber-200/70 pt-2 text-[11px] text-amber-900">
              <span className="font-semibold">Contradictions flagged: </span>
              {consistency.contradictionItems.join(' | ')}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Document-style specification */}
      <article className="print-sheet mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-6 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <FileCheck2 className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span>Project Specification Brief</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={brief.readinessStatus} size="md" />
              {isFallback ? (
                <StatusBadge status="fallback" label="Fallback" size="md" />
              ) : null}
            </div>
          </div>

          {isEditing ? (
            <input
              type="text"
              value={doc.title}
              aria-label="Project title"
              onChange={(event) => patchDoc({ title: event.target.value })}
              className="mt-3 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xl font-semibold tracking-tight text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          ) : (
            <h2 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-slate-900 sm:text-2xl">
              {doc.title}
            </h2>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-4 sm:grid-cols-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Source
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-700">{brief.clientLabel}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Completeness
              </p>
              <p
                className={`mt-0.5 text-xs font-semibold tabular-nums ${
                  coveredChecklistCount === totalChecklistCount
                    ? 'text-emerald-700'
                    : coveredChecklistCount > 0
                      ? 'text-amber-700'
                      : 'text-slate-600'
                }`}
              >
                {coveredChecklistCount} / {totalChecklistCount} covered
              </p>
              <div
                className="mt-1.5 flex h-1 w-full max-w-[110px] overflow-hidden rounded-full bg-slate-200/80"
                aria-hidden="true"
              >
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${completenessPct}%` }}
                />
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{ width: `${partialPct}%` }}
                />
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Confirmed
              </p>
              <p className="mt-0.5 text-xs font-semibold text-emerald-700 tabular-nums">
                {brief.confirmedCount} item{brief.confirmedCount === 1 ? '' : 's'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Open Decisions
              </p>
              <p className="mt-0.5 text-xs font-semibold text-amber-700 tabular-nums">
                {doc.unresolvedDecisions.filter((d) => !/^no unresolved/i.test(d.trim())).length} item
                {doc.unresolvedDecisions.filter((d) => !/^no unresolved/i.test(d.trim())).length === 1
                  ? ''
                  : 's'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Last Updated
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-700">{brief.updatedAt}</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 px-6 sm:px-10">
          <DocumentSection
            title="1. Project Overview"
            action={renderSectionCopyButton('overview', 'Copy section', formatOverviewSection(doc))}
          >
            <div className="space-y-4">
              <EditableField
                label="Project Objective"
                value={doc.objective}
                isEditing={isEditing}
                multiline
                onChange={(val) => patchDoc({ objective: val })}
              />
              <EditableField
                label="Target Users"
                value={doc.targetUsers ?? 'To be confirmed'}
                isEditing={isEditing}
                onChange={(val) => patchDoc({ targetUsers: val })}
              />
              <EditableField
                label="Summary"
                value={doc.summary ?? 'To be confirmed'}
                isEditing={isEditing}
                multiline
                onChange={(val) => patchDoc({ summary: val })}
              />
            </div>
          </DocumentSection>

          <DocumentSection
            title="2. Confirmed Scope"
            action={renderSectionCopyButton('scope', 'Copy section', formatConfirmedScopeSection(doc))}
          >
            <EditableBulletList
              items={doc.confirmedScope}
              isEditing={isEditing}
              bulletClass="bg-emerald-500"
              placeholder="Add confirmed scope item..."
              emptyLabel="To be confirmed — no verified confirmed scope items yet."
              onChange={(items) => patchDoc({ confirmedScope: items })}
            />
          </DocumentSection>

          <DocumentSection
            title="3. Deliverables"
            action={renderSectionCopyButton('deliverables', 'Copy section', formatDeliverablesSection(doc))}
          >
            <EditableBulletList
              items={doc.deliverables}
              isEditing={isEditing}
              bulletClass="bg-slate-400"
              placeholder="Add deliverable..."
              emptyLabel="To be confirmed."
              onChange={(items) => patchDoc({ deliverables: items })}
            />
          </DocumentSection>

          <DocumentSection
            title="4. Project Constraints"
            action={renderSectionCopyButton('constraints', 'Copy section', formatConstraintsSection(doc))}
          >
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <EditableField
                  label="Design Expectations"
                  value={doc.designExpectations ?? 'To be confirmed'}
                  isEditing={isEditing}
                  onChange={(val) => patchDoc({ designExpectations: val })}
                />
                <EditableField
                  label="Budget"
                  value={doc.budget ?? 'To be confirmed'}
                  isEditing={isEditing}
                  onChange={(val) => patchDoc({ budget: val })}
                />
              </div>
              <EditableField
                label="Deadline / Timeline"
                value={doc.timeline}
                isEditing={isEditing}
                onChange={(val) => patchDoc({ timeline: val })}
              />
              <div>
                <p className="mb-2 text-xs font-medium text-slate-600">
                  Technical &amp; Content Constraints
                </p>
                <EditableBulletList
                  items={doc.constraints}
                  isEditing={isEditing}
                  bulletClass="bg-slate-400"
                  placeholder="Add constraint..."
                  emptyLabel="To be confirmed."
                  onChange={(items) => patchDoc({ constraints: items })}
                />
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-slate-600">Responsibilities</p>
                <EditableBulletList
                  items={doc.responsibilities}
                  isEditing={isEditing}
                  bulletClass="bg-slate-400"
                  placeholder="Add responsibility..."
                  emptyLabel="To be confirmed."
                  onChange={(items) => patchDoc({ responsibilities: items })}
                />
              </div>
            </div>
          </DocumentSection>

          <DocumentSection
            title="5. Completion Criteria"
            action={renderSectionCopyButton('completion', 'Copy section', formatCompletionSection(doc))}
          >
            <div className="space-y-4">
              <EditableField
                label="Definition of Done"
                value={doc.definitionOfDone}
                isEditing={isEditing}
                multiline
                onChange={(val) => patchDoc({ definitionOfDone: val })}
              />
              <div>
                <p className="mb-2 text-xs font-medium text-slate-600">Acceptance Conditions</p>
                <EditableBulletList
                  items={doc.acceptanceConditions ?? []}
                  isEditing={isEditing}
                  bulletClass={
                    (doc.acceptanceConditions ?? []).length > 0 &&
                    (doc.acceptanceConditions ?? []).every((c) => !/to be confirmed/i.test(c))
                      ? 'bg-emerald-500'
                      : 'bg-slate-400'
                  }
                  placeholder="Add acceptance condition..."
                  emptyLabel="To be confirmed — define measurable launch acceptance criteria."
                  onChange={(items) => patchDoc({ acceptanceConditions: items })}
                />
              </div>
            </div>
          </DocumentSection>

          <DocumentSection
            title="6. Unresolved Decisions"
            action={renderSectionCopyButton('unresolved', 'Copy section', formatUnresolvedSection(doc))}
          >
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                Unclear, missing, or conflicting items requiring client confirmation
              </div>
              <EditableBulletList
                items={doc.unresolvedDecisions}
                isEditing={isEditing}
                bulletClass="bg-amber-600"
                placeholder="Add unresolved question or decision..."
                emptyLabel="No unresolved decisions remaining."
                onChange={(items) => patchDoc({ unresolvedDecisions: items })}
              />
            </div>
          </DocumentSection>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4 text-xs text-slate-500 sm:px-10">
          <span>Missing information remains “To be confirmed” and is never fabricated.</span>
          <span className="font-medium text-slate-600">
            {copyFeedback
              ? copyFeedback.ok
                ? 'Copied to clipboard'
                : 'Clipboard copy failed'
              : 'Plain-text / Markdown export ready'}
          </span>
        </div>
      </article>
    </div>
  );
}

function DocumentSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="py-6 break-inside-avoid">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</h3>
        {action ? <div className="no-print">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

function EditableField({
  label,
  value,
  isEditing,
  multiline = false,
  onChange,
}: {
  label: string;
  value: string;
  isEditing: boolean;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-600">{label}</p>
      {isEditing ? (
        multiline ? (
          <textarea
            value={value}
            rows={2}
            onChange={(event) => onChange(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        ) : (
          <input
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        )
      ) : (
        <p className="mt-1 text-sm leading-relaxed text-slate-700">{value}</p>
      )}
    </div>
  );
}
