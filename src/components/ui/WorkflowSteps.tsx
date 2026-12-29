import { Check } from 'lucide-react';
import type { AppPage } from '@/types/brief';

interface WorkflowStepsProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

const STEPS: { id: AppPage; step: number; label: string; hint: string }[] = [
  { id: 'new-brief', step: 1, label: 'Client Request', hint: 'Paste & mask' },
  { id: 'analysis-review', step: 2, label: 'Proof & Clarify', hint: 'Verify & replies' },
  { id: 'brief-preview', step: 3, label: 'Working Draft', hint: 'Edit & save' },
  { id: 'final-brief', step: 4, label: 'Final & Export', hint: 'PDF · DOCX · MD' },
];

export function WorkflowSteps({ currentPage, onNavigate }: WorkflowStepsProps) {
  const activeIdx = STEPS.findIndex((s) => s.id === currentPage);

  return (
    <nav
      aria-label="Brief workflow steps"
      className="no-print flex items-center gap-2 overflow-x-auto rounded-xl border border-slate-200/90 bg-white p-2 shadow-xs"
    >
      {STEPS.map((item, idx) => {
        const isActive = idx === activeIdx;
        const isDone = activeIdx > idx;

        return (
          <div key={item.id} className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'step' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : isDone
                    ? 'bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : item.step}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold leading-tight">
                  {item.label}
                </span>
                <span
                  className={`block truncate text-[10px] leading-tight ${
                    isActive
                      ? 'text-slate-300'
                      : isDone
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                  }`}
                >
                  {item.hint}
                </span>
              </span>
            </button>
            {idx < STEPS.length - 1 ? (
              <span className="hidden h-px w-3 shrink-0 bg-slate-200 sm:block" aria-hidden="true" />
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
