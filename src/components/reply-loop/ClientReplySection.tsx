import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  Cpu,
  History,
  Loader2,
  MessageSquareReply,
  Quote,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { MAX_REQUEST_LENGTH } from '@/schemas/analysis';
import {
  REQUIREMENT_CATEGORY_LABELS,
  type ClientReplyRecord,
  type ProposedBriefUpdate,
  type UpdateHistoryEntry,
} from '@/types/brief';

interface ClientReplySectionProps {
  replyText: string;
  onChangeReplyText: (text: string) => void;
  onSubmitReply: () => void;
  onRunReplyFallback: () => void;
  isAnalysingReply: boolean;
  replyError: { message: string; canUseFallback: boolean } | null;
  clientReplies: ClientReplyRecord[];
  proposedUpdates: ProposedBriefUpdate[];
  updateHistory: UpdateHistoryEntry[];
  onAcceptUpdate: (updateId: string) => void;
  onRejectUpdate: (updateId: string) => void;
  openQuestionsCount: number;
}

const SAMPLE_CLIENT_REPLY =
  'Actually, we need delivery by January 25 instead of the earlier target. Our approved budget is $5,500 fixed fee. We will supply all final page copy, therapist bios, and clinic photography. The project is done when mobile booking submissions arrive by email and we sign off on UAT.';

export function ClientReplySection({
  replyText,
  onChangeReplyText,
  onSubmitReply,
  onRunReplyFallback,
  isAnalysingReply,
  replyError,
  clientReplies,
  proposedUpdates,
  updateHistory,
  onAcceptUpdate,
  onRejectUpdate,
  openQuestionsCount,
}: ClientReplySectionProps) {
  const [showHistory, setShowHistory] = useState(true);
  const pendingUpdates = proposedUpdates.filter((u) => u.status === 'pending');
  const decidedUpdates = proposedUpdates.filter((u) => u.status !== 'pending');
  const isTooLong = replyText.length > MAX_REQUEST_LENGTH;

  return (
    <section
      aria-label="Client reply loop"
      className="space-y-4 rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MessageSquareReply className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Client Reply
            {pendingUpdates.length > 0 ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 tabular-nums">
                {pendingUpdates.length} pending review
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Paste the client&apos;s reply to extract updates, detect contradictions, and refresh
            Start Readiness without overwriting the original request.
          </p>
        </div>
        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
          {openQuestionsCount} open question{openQuestionsCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Reply Input Box */}
      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-700">
            Paste client reply message
          </span>
          <button
            type="button"
            disabled={isAnalysingReply}
            onClick={() => onChangeReplyText(SAMPLE_CLIENT_REPLY)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-slate-400" aria-hidden="true" />
            Load Sample Reply
          </button>
        </div>

        <textarea
          value={replyText}
          disabled={isAnalysingReply}
          onChange={(e) => onChangeReplyText(e.target.value)}
          rows={5}
          placeholder="Paste the client's reply email or chat message here (e.g., 'Actually, we need delivery by January 25. We will supply all final copy and images. Budget is $4,000.')"
          className="block w-full resize-y rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:opacity-60"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
            <span className={isTooLong ? 'font-medium text-rose-700' : undefined}>
              {replyText.length.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
            </span>
          </div>

          <PrimaryButton
            variant="primary"
            size="sm"
            disabled={isAnalysingReply || isTooLong || !replyText.trim()}
            leftIcon={
              isAnalysingReply ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
              )
            }
            onClick={onSubmitReply}
          >
            {isAnalysingReply ? 'Analysing Reply…' : 'Submit Reply'}
          </PrimaryButton>
        </div>

        <div
          role="note"
          className="flex items-start gap-2 rounded-md border border-amber-200/90 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900"
        >
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Privacy notice: detected email addresses and phone numbers are masked before sending to{' '}
            <code className="font-mono text-amber-950">/api/analyse-reply</code>. Reply quotations
            are verified strictly against the client reply text, never against the original request
            alone.
          </p>
        </div>
      </div>

      {/* API Error Banner preserving reply text */}
      {replyError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-rose-950">Reply analysis failed</p>
              <p className="mt-0.5">{replyError.message}</p>
              {replyError.canUseFallback ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <PrimaryButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<Cpu className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={onRunReplyFallback}
                  >
                    Run Rule-Based Reply Fallback
                  </PrimaryButton>
                  <PrimaryButton variant="ghost" size="sm" onClick={onSubmitReply}>
                    Retry
                  </PrimaryButton>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Latest Reply Warnings */}
      {clientReplies.length > 0 && clientReplies[0].warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-[11px] text-amber-950">
          {clientReplies[0].warnings.map((w) => (
            <p key={w}>• {w}</p>
          ))}
        </div>
      ) : null}

      {/* Proposed Updates / Change Comparison */}
      {pendingUpdates.length > 0 ? (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Change Comparison — Review Proposed Updates ({pendingUpdates.length})
          </h3>
          <div className="space-y-2.5">
            {pendingUpdates.map((upd) => (
              <article
                key={upd.id}
                className={`rounded-lg border p-3.5 ${
                  upd.changeType === 'contradiction'
                    ? 'border-rose-300 bg-rose-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        upd.changeType === 'contradiction'
                          ? 'border-rose-200 bg-rose-100 text-rose-800'
                          : upd.changeType === 'updated'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-sky-200 bg-sky-50 text-sky-800'
                      }`}
                    >
                      {upd.changeType === 'contradiction'
                        ? 'Contradiction / Changed'
                        : upd.changeType === 'updated'
                          ? 'Updated Requirement'
                          : 'New Information'}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {REQUIREMENT_CATEGORY_LABELS[upd.category]}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">
                      Source: {upd.sourceLabel}
                    </span>
                  </div>
                  <StatusBadge status={upd.evidenceStatus} />
                </div>

                <div className="mt-2.5 grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Previous
                    </p>
                    <p className="mt-0.5 text-slate-600">
                      {upd.previousValue ?? 'Not previously stated'}
                    </p>
                  </div>
                  <ArrowRight className="hidden h-3.5 w-3.5 text-slate-400 sm:block" aria-hidden="true" />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      New ({upd.replyLabel})
                    </p>
                    <p className="mt-0.5 font-medium text-slate-900">{upd.newValue}</p>
                  </div>
                </div>

                {upd.sourceQuote ? (
                  <blockquote className="mt-2 flex gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-[11px] text-slate-700">
                    <Quote className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>“{upd.sourceQuote}”</span>
                  </blockquote>
                ) : null}

                {upd.invalidReason ? (
                  <p className="mt-2 flex items-start gap-1.5 rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{upd.invalidReason}</span>
                  </p>
                ) : null}

                <p className="mt-2 text-[11px] text-slate-500">{upd.whatChanged}</p>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                  <PrimaryButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<X className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />}
                    onClick={() => onRejectUpdate(upd.id)}
                  >
                    Reject (Keep Previous)
                  </PrimaryButton>
                  <PrimaryButton
                    variant="primary"
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />}
                    onClick={() => onAcceptUpdate(upd.id)}
                  >
                    Accept Update
                  </PrimaryButton>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {decidedUpdates.length > 0 ? (
        <div className="text-[11px] text-slate-500">
          Processed updates: {decidedUpdates.filter((u) => u.status === 'accepted').length} accepted ·{' '}
          {decidedUpdates.filter((u) => u.status === 'rejected').length} rejected.
        </div>
      ) : null}

      {/* Update History */}
      {updateHistory.length > 0 ? (
        <div className="border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            className="flex w-full items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            <span className="inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Update History ({updateHistory.length})
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {showHistory ? 'Hide' : 'Show'}
            </span>
          </button>

          {showHistory ? (
            <ul className="mt-3 space-y-2">
              {updateHistory.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span
                      className={`font-semibold ${
                        entry.action === 'update_accepted'
                          ? 'text-emerald-700'
                          : entry.action === 'update_rejected'
                            ? 'text-rose-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {entry.summary}
                    </span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  {entry.previousValue || entry.newValue ? (
                    <p className="mt-0.5 text-slate-500">
                      {entry.previousValue ? `From: ${entry.previousValue}` : ''}
                      {entry.previousValue && entry.newValue ? ' → ' : ''}
                      {entry.newValue ? `To: ${entry.newValue}` : ''}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
