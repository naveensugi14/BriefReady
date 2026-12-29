import {
  FileCheck2,
  FileText,
  HelpCircle,
  ListChecks,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';

interface HowItWorksPageProps {
  onCreateNewBrief: () => void;
}

const STEPS = [
  {
    number: '01',
    title: 'Paste the original client request',
    description:
      'Drop in the raw email, chat message, or call summary. BriefReady preserves the original text read-only and detects common vague terms.',
    icon: MessageSquarePlus,
  },
  {
    number: '02',
    title: 'Extract & classify with evidence',
    description:
      'Server-side Gemini analysis (with rule-based fallback) categorises requirements as Confirmed, Unclear, or Missing without inventing deliverables.',
    icon: Sparkles,
  },
  {
    number: '03',
    title: 'Proof Check every quotation',
    description:
      'Deterministic checks verify each supporting quote against its exact source text, highlight matches inline, and flag negations and invalid citations.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Audit the 10-item Gap Check',
    description:
      'A fixed checklist tracks objective, target users, pages, features, content, design, deadline, budget, responsibilities, and definition of done.',
    icon: ListChecks,
  },
  {
    number: '05',
    title: 'Manage ranked clarification questions',
    description:
      'Prioritised questions are generated from missing items, unclear requirements, vague phrases, and contradictions — ready to edit, reorder, and copy.',
    icon: HelpCircle,
  },
  {
    number: '06',
    title: 'Close the loop with client replies',
    description:
      'Paste client replies to extract verified answers, detect changed deadlines and contradictions, accept or reject updates, and keep full change history.',
    icon: RefreshCw,
  },
];

export function HowItWorksPage({ onCreateNewBrief }: HowItWorksPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="How It Works"
        description="BriefReady combines server-side AI extraction with deterministic quotation, gap, and reply-verification engines so teams never start on guesswork."
        actions={
          <PrimaryButton
            variant="primary"
            leftIcon={<FileText className="h-4 w-4" aria-hidden="true" />}
            onClick={onCreateNewBrief}
          >
            Try New Brief Flow
          </PrimaryButton>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <article
              key={step.number}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                  {step.number}
                </span>
              </div>
              <h2 className="mt-4 text-sm font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.description}</p>
            </article>
          );
        })}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileCheck2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
          Honesty &amp; Security Principles
        </div>
        <div className="mt-4 grid gap-4 text-xs leading-relaxed text-slate-600 sm:grid-cols-3">
          <div>
            <p className="font-semibold text-slate-800">Server-side AI only</p>
            <p className="mt-1">
              Gemini API keys remain strictly inside Vercel serverless functions (
              <code className="font-mono text-slate-700">/api/analyse</code> and{' '}
              <code className="font-mono text-slate-700">/api/analyse-reply</code>) and are never
              exposed to browser code.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Quote check ≠ blind trust</p>
            <p className="mt-1">
              Verifying a quote exists in its source prevents invented citations, but humans still
              review negations, contradictions, and proposed reply updates before accepting them.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Privacy-first local storage</p>
            <p className="mt-1">
              Briefs, questions, replies, and change history stay in browser localStorage with no
              account system. Email addresses and phone numbers are masked before AI calls.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
