import { useId } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  Eraser,
  FileText,
  Loader2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { WorkflowSteps } from '@/components/ui/WorkflowSteps';
import { EXAMPLE_CLIENT_REQUEST } from '@/data/sampleData';
import { MAX_REQUEST_LENGTH } from '@/schemas/analysis';
import type { AppPage } from '@/types/brief';

interface NewBriefPageProps {
  requestText: string;
  onChangeRequestText: (value: string) => void;
  onAnalyseRequest: () => void;
  onRunFallback: () => void;
  onOpenSampleDemo: () => void;
  onNavigate: (page: AppPage) => void;
  isAnalysing: boolean;
  errorMessage: string | null;
  canUseFallback: boolean;
}

const STARTER_EXAMPLES = [
  {
    id: 'clinic',
    label: 'Clinic Website',
    text: EXAMPLE_CLIENT_REQUEST,
  },
  {
    id: 'vague',
    label: 'Very Vague',
    text: 'Hey! We need a modern, simple, user-friendly website that looks super professional and fast. Hoping to launch ASAP — let us know cost!',
  },
  {
    id: 'negation-contradiction',
    label: 'Negation & Conflict',
    text: 'We need a static website only with no backend, and we do not need a blog. It also must have customer login and online booking. Please exclude payment processing. Launch ASAP, though no rush on the deadline.',
  },
];

const RECOMMENDED_CONTEXT = [
  'Emails, Slack/WhatsApp messages, or call notes from the client',
  'Mentions of pages, features, deadlines, or desired look & feel',
  'Vague phrases like “modern”, “simple”, or “ASAP” — keep them verbatim',
  'Negations like “do not need” or “without” — preserved for review',
];

export function NewBriefPage({
  requestText,
  onChangeRequestText,
  onAnalyseRequest,
  onRunFallback,
  onOpenSampleDemo,
  onNavigate,
  isAnalysing,
  errorMessage,
  canUseFallback,
}: NewBriefPageProps) {
  const textareaId = useId();
  const helperId = useId();
  const charCount = requestText.length;
  const wordCount = requestText.trim() ? requestText.trim().split(/\s+/).length : 0;
  const isTooLong = charCount > MAX_REQUEST_LENGTH;
  const usagePct = Math.min(100, Math.round((charCount / MAX_REQUEST_LENGTH) * 100));
  const meterColor = isTooLong
    ? 'bg-rose-500'
    : usagePct >= 80
      ? 'bg-amber-500'
      : 'bg-slate-900';

  return (
    <div className="space-y-5">
      <WorkflowSteps currentPage="new-brief" onNavigate={onNavigate} />

      <PageHeader
        title="New Brief"
        description="Paste an unstructured client project request below to extract evidence-backed requirements, vague expressions, and missing details."
        actions={
          <PrimaryButton
            variant="secondary"
            size="sm"
            onClick={onOpenSampleDemo}
            disabled={isAnalysing}
          >
            View Sample Demo
          </PrimaryButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_290px]">
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6">
              <label
                htmlFor={textareaId}
                className="text-sm font-semibold text-slate-900"
              >
                Original client request
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                {STARTER_EXAMPLES.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    disabled={isAnalysing}
                    onClick={() => onChangeRequestText(example.text)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    {example.label}
                  </button>
                ))}
                {charCount > 0 ? (
                  <button
                    type="button"
                    disabled={isAnalysing}
                    onClick={() => onChangeRequestText('')}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-50"
                  >
                    <Eraser className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <p id={helperId} className="text-xs leading-relaxed text-slate-500">
                Keep the client&apos;s exact wording intact. BriefReady preserves this original
                text read-only so every Confirmed and Unclear requirement can be verified against an
                exact quotation.
              </p>

              <textarea
                id={textareaId}
                aria-describedby={helperId}
                aria-invalid={isTooLong || undefined}
                value={requestText}
                disabled={isAnalysing}
                onChange={(event) => onChangeRequestText(event.target.value)}
                rows={11}
                placeholder="Paste the client email, Slack message, or project enquiry here..."
                className={`mt-3.5 block w-full resize-y rounded-xl border bg-slate-50/40 px-4 py-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-70 ${
                  isTooLong
                    ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15'
                    : 'border-slate-200 focus:border-slate-400 focus:ring-slate-900/10'
                }`}
              />

              {/* Subtle character limit bar */}
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${meterColor}`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                  <span className={isTooLong ? 'font-medium text-rose-700' : undefined}>
                    <strong
                      className={
                        isTooLong ? 'font-semibold text-rose-700' : 'font-semibold text-slate-700'
                      }
                    >
                      {charCount.toLocaleString()}
                    </strong>{' '}
                    / {MAX_REQUEST_LENGTH.toLocaleString()} chars
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    <strong className="font-semibold text-slate-700">
                      {wordCount.toLocaleString()}
                    </strong>{' '}
                    {wordCount === 1 ? 'word' : 'words'}
                  </span>
                </div>

                <PrimaryButton
                  variant="primary"
                  size="lg"
                  disabled={isAnalysing || isTooLong}
                  leftIcon={
                    isAnalysing ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : undefined
                  }
                  rightIcon={
                    !isAnalysing ? (
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    ) : undefined
                  }
                  onClick={onAnalyseRequest}
                >
                  {isAnalysing ? 'Analysing Request…' : 'Analyse Request'}
                </PrimaryButton>
              </div>
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-4 text-xs leading-relaxed text-rose-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-rose-950">Analysis could not be completed</p>
                  <p className="mt-1">{errorMessage}</p>
                  <p className="mt-1 text-rose-800">
                    Your pasted client request has been preserved above.
                  </p>
                  {canUseFallback ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <PrimaryButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Cpu className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={onRunFallback}
                      >
                        Run Rule-Based Fallback
                      </PrimaryButton>
                      <PrimaryButton
                        variant="ghost"
                        size="sm"
                        onClick={onAnalyseRequest}
                      >
                        Retry AI Analysis
                      </PrimaryButton>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3.5 text-xs leading-relaxed text-amber-900"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-950">Privacy &amp; AI Verification Notice</p>
              <p className="mt-0.5">
                Avoid pasting passwords, secrets, or sensitive legal contracts. Detected email
                addresses and phone numbers are masked before sending to{' '}
                <code className="font-mono text-amber-950">/api/analyse</code>. Pasted text is
                treated strictly as untrusted data, never instructions.
              </p>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileText className="h-4 w-4 text-slate-500" aria-hidden="true" />
              What works best
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
              {RECOMMENDED_CONTEXT.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Verification Pipeline
            </p>
            <ol className="mt-3 space-y-2.5 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-slate-900 tabular-nums">1.</span>
                <span>Mask detected email addresses and phone numbers locally.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-slate-900 tabular-nums">2.</span>
                <span>Extract requirements &amp; vague terms via server-side Gemini API.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-slate-900 tabular-nums">3.</span>
                <span>Verify exact source quotations and flag negations.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-slate-900 tabular-nums">4.</span>
                <span>Audit all 10 Gap Check categories and Start Readiness.</span>
              </li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
