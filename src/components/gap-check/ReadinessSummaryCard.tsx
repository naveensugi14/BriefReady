import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ReadinessSummary } from '@/types/brief';

interface ReadinessSummaryCardProps {
  readiness: ReadinessSummary;
}

export function ReadinessSummaryCard({ readiness }: ReadinessSummaryCardProps) {
  return (
    <section
      aria-label="Start readiness summary"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              readiness.isReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
            aria-hidden="true"
          >
            {readiness.isReady ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Start Readiness</h2>
              <StatusBadge status={readiness.status} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {readiness.isReady
                ? 'All critical checklist areas are backed by verified evidence.'
                : `${readiness.criticalBlockersCount} critical blocker${readiness.criticalBlockersCount === 1 ? '' : 's'} must be resolved before kicking off.`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <MetricPill label="Checklist" value={readiness.totalChecklistItems} tone="neutral" />
          <MetricPill label="Covered" value={readiness.coveredCount} tone="emerald" />
          <MetricPill label="Partial" value={readiness.partialCount} tone="amber" />
          <MetricPill label="Missing" value={readiness.missingCount} tone="rose" />
          <MetricPill
            label="Blockers"
            value={readiness.criticalBlockersCount}
            tone={readiness.criticalBlockersCount > 0 ? 'rose' : 'emerald'}
          />
        </div>
      </div>

      {readiness.blockers.length > 0 ? (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Critical Blockers
          </p>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {readiness.blockers.map((blocker) => (
              <li
                key={blocker.id}
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-rose-950">{blocker.label}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-rose-800">
                    {blocker.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function MetricPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'neutral' | 'emerald' | 'amber' | 'rose';
}) {
  const valueTone =
    tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'amber'
        ? 'text-amber-700'
        : tone === 'rose'
          ? 'text-rose-700'
          : 'text-slate-900';

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-center">
      <p className={`text-sm font-semibold tabular-nums ${valueTone}`}>{value}</p>
      <p className="text-[10px] font-medium text-slate-500">{label}</p>
    </div>
  );
}
