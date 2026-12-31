import {
  FileCheck2,
  FileText,
  HelpCircle,
  ListChecks,
  MessageSquarePlus,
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
      'Drop in the raw email, chat message, or call notes. BriefReady preserves the exact wording read-only and masks detected emails and phone numbers before AI analysis.',
    icon: MessageSquarePlus,
  },
  {
    number: '02',
    title: 'Extract & classify with citations',
    description:
      'Server-side Gemini analysis (with deterministic rule-based fallback) extracts deliverables, features, constraints, dates, and responsibilities as Confirmed, Unclear, or Missing.',
    icon: Sparkles,
  },
  {
    number: '03',
    title: 'Verify verbatim quotes & vague terms',
    description:
      'Every Confirmed and Unclear item is checked against the original request with inline highlighting, while vague phrases like "modern", "simple", or "ASAP" are flagged clearly.',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Audit the deliverables checklist',
    description:
      'A fixed 10-item checklist tracks objective, target users, pages, features, content, design, deadline, budget, responsibilities, and definition of done.',
    icon: ListChecks,
  },
  {
    number: '05',
    title: 'Copy prioritized client questions',
    description:
      'Plain-English questions with concrete examples are ranked from missing details, unclear requirements, and vague terms — ready to edit and copy in one click.',
    icon: HelpCircle,
  },
  {
    number: '06',
    title: 'Edit & export the draft brief',
    description:
      'Generate an editable draft brief using only confirmed details, keep unresolved fields marked "To be confirmed", copy sections, or export clean Markdown.',
    icon: FileText,
  },
];

export function HowItWorksPage({ onCreateNewBrief }: HowItWorksPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="How It Works"
        description="BriefReady combines server-side AI extraction with deterministic citation checks so freelancers and small teams turn vague client requests into clear draft briefs."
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
              Gemini API keys remain strictly inside the Vercel serverless function (
              <code className="font-mono text-slate-700">/api/analyse</code>) and are never exposed
              to browser code.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Quote check ≠ blind trust</p>
            <p className="mt-1">
              Verifying a quote exists in the original text prevents invented citations, while
              humans still review negations and vague wording before finalizing scope.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Privacy-first local storage</p>
            <p className="mt-1">
              Briefs and clarification questions stay in browser localStorage with no account
              system. Email addresses and phone numbers are masked before AI calls.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
