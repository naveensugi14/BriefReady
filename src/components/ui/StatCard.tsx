import type { ReactNode } from 'react';

type StatTone = 'neutral' | 'confirmed' | 'unclear' | 'missing';

interface StatCardProps {
  label: string;
  value: number | string;
  helperText: string;
  icon: ReactNode;
  tone?: StatTone;
}

const ICON_TONE_CLASSES: Record<StatTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  unclear: 'bg-amber-50 text-amber-700 border-amber-200',
  missing: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function StatCard({ label, value, helperText, icon, tone = 'neutral' }: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-colors duration-150 hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${ICON_TONE_CLASSES[tone]}`}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{helperText}</p>
    </div>
  );
}
