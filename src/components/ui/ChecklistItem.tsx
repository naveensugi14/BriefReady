import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { GapChecklistEntry } from '@/types/brief';

interface ChecklistItemProps {
  item: GapChecklistEntry;
}

export function ChecklistItem({ item }: ChecklistItemProps) {
  const Icon =
    item.coverage === 'covered'
      ? CheckCircle2
      : item.coverage === 'partial'
        ? AlertTriangle
        : AlertCircle;

  const iconColor =
    item.coverage === 'covered'
      ? 'text-emerald-600'
      : item.coverage === 'partial'
        ? 'text-amber-600'
        : 'text-rose-600';

  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">{item.label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.summary}</p>
        </div>
      </div>
      <StatusBadge status={item.coverage} />
    </div>
  );
}
