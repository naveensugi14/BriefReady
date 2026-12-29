import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Cpu,
  FileText,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export type StatusVariant =
  | 'confirmed'
  | 'unclear'
  | 'missing'
  | 'covered'
  | 'partial'
  | 'ready'
  | 'needs_clarification'
  | 'draft'
  | 'verified'
  | 'needs_review'
  | 'unverified'
  | 'invalid'
  | 'missing_evidence'
  | 'ai'
  | 'fallback'
  | 'sample';

interface StatusBadgeProps {
  status: StatusVariant;
  label?: string;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  StatusVariant,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  confirmed: {
    label: 'Confirmed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  covered: {
    label: 'Covered',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  ready: {
    label: 'Ready to Start',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  verified: {
    label: 'Verified',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: AlertTriangle,
  },
  partial: {
    label: 'Partially Covered',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: AlertTriangle,
  },
  needs_clarification: {
    label: 'Needs Clarification',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock3,
  },
  needs_review: {
    label: 'Needs Review',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: ShieldAlert,
  },
  missing: {
    label: 'Missing',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: AlertCircle,
  },
  missing_evidence: {
    label: 'Missing Evidence',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: CircleDashed,
  },
  invalid: {
    label: 'Invalid',
    className: 'bg-rose-50 text-rose-700 border-rose-300',
    icon: AlertCircle,
  },
  unverified: {
    label: 'Invalid',
    className: 'bg-rose-50 text-rose-700 border-rose-300',
    icon: AlertCircle,
  },
  draft: {
    label: 'Draft',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: FileText,
  },
  ai: {
    label: 'Gemini AI Analysis',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: Sparkles,
  },
  fallback: {
    label: 'Rule-Based Fallback',
    className: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: Cpu,
  },
  sample: {
    label: 'Sample Data',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: Sparkles,
  },
};

export function StatusBadge({ status, label, size = 'sm' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? {
    label: status,
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: CircleDashed,
  };
  const Icon = config.icon;
  const sizeClass =
    size === 'sm' ? 'px-2 py-0.5 text-[11px] gap-1' : 'px-2.5 py-1 text-xs gap-1.5';
  const iconClass = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border font-medium whitespace-nowrap ${sizeClass} ${config.className}`}
    >
      <Icon className={iconClass} aria-hidden="true" />
      <span>{label ?? config.label}</span>
    </span>
  );
}
