import { useState } from 'react';
import { FilePlus2, FolderOpen, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { BriefReadinessStatus, BriefRecord } from '@/types/brief';

interface MyBriefsPageProps {
  briefs: BriefRecord[];
  showSampleData: boolean;
  onCreateNewBrief: () => void;
  onOpenAnalysis: (briefId: string) => void;
  onOpenPreview: (briefId: string) => void;
  onDeleteBrief: (briefId: string) => void;
}

type StatusFilter = 'all' | BriefReadinessStatus;

export function MyBriefsPage({
  briefs,
  showSampleData,
  onCreateNewBrief,
  onOpenAnalysis,
  onOpenPreview,
  onDeleteBrief,
}: MyBriefsPageProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredBriefs = briefs.filter((brief) => {
    const matchesStatus =
      statusFilter === 'all' || brief.readinessStatus === statusFilter;
    const matchesQuery =
      !normalizedQuery ||
      brief.title.toLowerCase().includes(normalizedQuery) ||
      brief.clientLabel.toLowerCase().includes(normalizedQuery);
    return matchesStatus && matchesQuery;
  });

  const filters: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'needs_clarification', label: 'Needs Clarification' },
    { id: 'ready', label: 'Ready to Start' },
    { id: 'draft', label: 'Draft' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Briefs"
        description="Browse saved project briefs stored locally in your browser, inspect requirement analyses, and open editable previews."
        badge={showSampleData ? <StatusBadge status="sample" label="Includes Samples" /> : undefined}
        actions={
          <PrimaryButton
            variant="primary"
            leftIcon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}
            onClick={onCreateNewBrief}
          >
            Create New Brief
          </PrimaryButton>
        }
      />

      {briefs.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No saved briefs yet"
          description="Start by pasting a client request on the New Brief page. Reviewed briefs are saved automatically to your browser localStorage."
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
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search briefs..."
                aria-label="Search briefs"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
              {filters.map((item) => {
                const active = statusFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStatusFilter(item.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredBriefs.length === 0 ? (
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title="No matching briefs"
              description="Try clearing your search term or selecting a different readiness status."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredBriefs.map((brief) => {
                const isConfirming = confirmDeleteId === brief.id;
                return (
                  <article
                    key={brief.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors hover:border-slate-300"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={brief.readinessStatus} />
                          {brief.isSampleData ? (
                            <StatusBadge status="sample" label="Sample" />
                          ) : brief.savedAt ? (
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                              Saved
                            </span>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {brief.updatedAt}
                        </span>
                      </div>
                      <h2 className="mt-3 text-sm font-semibold leading-snug text-slate-900">
                        {brief.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">{brief.clientLabel}</p>

                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-center">
                        <div>
                          <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                            {brief.confirmedCount}
                          </p>
                          <p className="text-[10px] text-slate-500">Confirmed</p>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-amber-700 tabular-nums">
                            {brief.unclearCount}
                          </p>
                          <p className="text-[10px] text-slate-500">Unclear</p>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-rose-700 tabular-nums">
                            {brief.missingCount}
                          </p>
                          <p className="text-[10px] text-slate-500">Missing</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                      {isConfirming ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
                          <span>Delete this saved brief?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteBrief(brief.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-rose-600 px-2 py-1 font-medium text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-slate-200 bg-white px-2 py-1 font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <PrimaryButton
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            onClick={() => onOpenAnalysis(brief.id)}
                          >
                            Analysis
                          </PrimaryButton>
                          <PrimaryButton
                            variant="primary"
                            size="sm"
                            className="flex-1"
                            onClick={() => onOpenPreview(brief.id)}
                          >
                            Preview Brief
                          </PrimaryButton>
                          {!brief.isSampleData ? (
                            <button
                              type="button"
                              aria-label={`Delete ${brief.title}`}
                              onClick={() => setConfirmDeleteId(brief.id)}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
