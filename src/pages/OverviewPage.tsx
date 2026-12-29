import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FilePlus2,
  FileText,
  FolderOpen,
  ListChecks,
  MessageSquarePlus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { BriefRecord } from '@/types/brief';

interface OverviewPageProps {
  briefs: BriefRecord[];
  showSampleData: boolean;
  onToggleSampleData: () => void;
  onCreateNewBrief: () => void;
  onOpenAnalysis: (briefId: string) => void;
  onOpenPreview: (briefId: string) => void;
  onViewAllBriefs: () => void;
}

const WORKFLOW_HIGHLIGHTS = [
  {
    icon: MessageSquarePlus,
    title: '1. Paste raw request',
    detail: 'Preserve exact client wording and mask emails/phones before analysis.',
  },
  {
    icon: ShieldCheck,
    title: '2. Verify proof & gaps',
    detail: 'Check verbatim quotes, flag negations, and audit all 10 checklist items.',
  },
  {
    icon: ListChecks,
    title: '3. Share a clean brief',
    detail: 'Keep confirmed scope separate from unresolved “To be confirmed” decisions.',
  },
];

export function OverviewPage({
  briefs,
  showSampleData,
  onToggleSampleData,
  onCreateNewBrief,
  onOpenAnalysis,
  onOpenPreview,
  onViewAllBriefs,
}: OverviewPageProps) {
  const totalBriefs = briefs.length;
  const savedCount = briefs.filter((b) => !b.isSampleData).length;
  const needsClarification = briefs.filter(
    (b) => b.readinessStatus === 'needs_clarification'
  ).length;
  const readyToStart = briefs.filter((b) => b.readinessStatus === 'ready').length;

  return (
    <div className="space-y-6">
      {/* Clean executive hero panel */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-slate-700">
                BriefReady Workspace
              </span>
              {showSampleData ? <StatusBadge status="sample" label="Samples Visible" /> : null}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-slate-900 sm:text-[28px]">
              Turn vague requests into verified project briefs
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Extract structured requirements backed by verbatim client quotes, catch missing
              deadlines and budgets early, and export clean specifications you can trust before
              starting work.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <PrimaryButton
              variant="secondary"
              size="md"
              leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              onClick={onToggleSampleData}
            >
              {showSampleData ? 'Hide Samples' : 'Show Samples'}
            </PrimaryButton>
            <PrimaryButton
              variant="primary"
              size="lg"
              leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
              onClick={onCreateNewBrief}
            >
              Create New Brief
            </PrimaryButton>
          </div>
        </div>

        <div className="mt-6 grid gap-3 border-t border-slate-100 pt-6 sm:grid-cols-3">
          {WORKFLOW_HIGHLIGHTS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-xs">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{step.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                    {step.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total briefs"
          value={totalBriefs}
          helperText={
            savedCount > 0
              ? `${savedCount} saved locally${showSampleData ? ' · includes samples' : ''}`
              : showSampleData
                ? 'Sample demonstration briefs'
                : 'No briefs created yet'
          }
          icon={<FileText className="h-4 w-4" />}
          tone="neutral"
        />
        <StatCard
          label="Requiring clarification"
          value={needsClarification}
          helperText="Open scope, date, or evidence blockers"
          icon={<Clock3 className="h-4 w-4" />}
          tone="unclear"
        />
        <StatCard
          label="Ready-to-start projects"
          value={readyToStart}
          helperText="All critical checklist items verified"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="confirmed"
        />
      </section>

      <section aria-labelledby="recent-briefs-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 id="recent-briefs-heading" className="text-sm font-semibold text-slate-900">
              Recent Briefs
            </h2>
            {briefs.length > 0 ? (
              <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                {briefs.length}
              </span>
            ) : null}
          </div>
          {briefs.length > 0 ? (
            <button
              type="button"
              onClick={onViewAllBriefs}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {briefs.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-5 w-5" />}
            title="No project briefs yet"
            description="Paste a client email, message, or RFP snippet to extract requirements, verify source quotations, and draft a clear, evidence-backed brief."
            action={
              <PrimaryButton
                variant="primary"
                leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
                onClick={onCreateNewBrief}
              >
                Create New Brief
              </PrimaryButton>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            <ul className="divide-y divide-slate-100">
              {briefs.map((brief) => (
                <li
                  key={brief.id}
                  className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(brief.id)}
                        className="truncate text-left text-sm font-semibold text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
                      >
                        {brief.title}
                      </button>
                      <StatusBadge status={brief.readinessStatus} />
                      {brief.isSampleData ? (
                        <StatusBadge status="sample" label="Sample" />
                      ) : brief.savedAt ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Saved
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>{brief.clientLabel}</span>
                      <span>{brief.updatedAt}</span>
                      <span className="tabular-nums">
                        <span className="font-medium text-emerald-700">
                          {brief.confirmedCount} confirmed
                        </span>{' '}
                        ·{' '}
                        <span className="font-medium text-amber-700">
                          {brief.unclearCount} unclear
                        </span>{' '}
                        ·{' '}
                        <span className="font-medium text-rose-700">
                          {brief.missingCount} missing
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <PrimaryButton
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenAnalysis(brief.id)}
                    >
                      Review Analysis
                    </PrimaryButton>
                    <PrimaryButton
                      variant="ghost"
                      size="sm"
                      onClick={() => onOpenPreview(brief.id)}
                    >
                      Preview Brief
                    </PrimaryButton>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
